from decimal import Decimal
from io import StringIO
from unittest.mock import patch

from django.contrib.auth.models import User
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Note


class HealthCheckTests(APITestCase):
    def test_health_check_is_public(self):
        response = self.client.get(reverse("health-check"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, {"status": "ok"})


class UserRegistrationTests(APITestCase):
    def test_register_omits_password_from_response_and_logs(self):
        with patch("sys.stdout", new_callable=StringIO) as fake_out:
            response = self.client.post(
                reverse("register"),
                {"username": "alice", "password": "SuperSecretPassword123!"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["username"], "alice")
        self.assertNotIn("password", response.data)
        self.assertNotIn("SuperSecretPassword123!", fake_out.getvalue())


class NoteAPITests(APITestCase):
    def setUp(self):
        self.user_a = User.objects.create_user(username="alice", password="password123")
        self.user_b = User.objects.create_user(username="bob", password="password123")

        self.note_dec_1 = Note.objects.create(
            title="Lunch", using_date="2026-12-10", amount=Decimal("65.00"), author=self.user_a
        )
        self.note_dec_2 = Note.objects.create(
            title="Refund", using_date="2026-12-12", amount=Decimal("-15.50"), author=self.user_a
        )
        self.note_nov = Note.objects.create(
            title="Transport", using_date="2026-11-20", amount=Decimal("40.00"), author=self.user_a
        )
        self.note_prev_year = Note.objects.create(
            title="Dinner", using_date="2025-06-05", amount=Decimal("70.00"), author=self.user_a
        )
        self.note_other_user = Note.objects.create(
            title="Bob Dinner", using_date="2026-12-11", amount=Decimal("80.00"), author=self.user_b
        )

    def test_unauthenticated_requests_rejected(self):
        response = self.client.get(reverse("note-list"))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_list_returns_only_users_notes_paginated(self):
        self.client.force_authenticate(user=self.user_a)
        response = self.client.get(reverse("note-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 4)
        titles = [item["title"] for item in response.data["results"]]
        self.assertEqual(titles, ["Refund", "Lunch", "Transport", "Dinner"])

    def test_filter_by_month(self):
        self.client.force_authenticate(user=self.user_a)
        response = self.client.get(reverse("note-list"), {"month": "2026-12"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)
        titles = [item["title"] for item in response.data["results"]]
        self.assertEqual(titles, ["Refund", "Lunch"])

    def test_invalid_month_returns_400(self):
        self.client.force_authenticate(user=self.user_a)
        for bad_value in ("2026-13", "2026-1", "invalid", "26-12"):
            response = self.client.get(reverse("note-list"), {"month": bad_value})
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_summary_aggregates_including_categories_and_negative_amounts(self):
        self.client.force_authenticate(user=self.user_a)
        response = self.client.get(reverse("note-summary"), {"month": "2026-12"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data,
            {
                "month": "2026-12",
                "total": "49.50",
                "count": 2,
                "categories": [
                    {"category": "Lunch", "total": "65.00", "count": 1},
                    {"category": "Others", "total": "-15.50", "count": 1},
                ],
            },
        )

    def test_summary_empty_month_returns_zero(self):
        self.client.force_authenticate(user=self.user_a)
        response = self.client.get(reverse("note-summary"), {"month": "2025-01"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data,
            {"month": "2025-01", "total": "0.00", "count": 0, "categories": []},
        )

    def test_history_all_and_year_filters(self):
        self.client.force_authenticate(user=self.user_a)

        all_res = self.client.get(reverse("note-history"), {"all": "true"})
        self.assertEqual(all_res.status_code, status.HTTP_200_OK)
        self.assertEqual(all_res.data["available_years"], [2026, 2025])
        self.assertEqual(
            all_res.data["months"],
            [
                {"month": "2026-12", "total": "49.50", "count": 2},
                {"month": "2026-11", "total": "40.00", "count": 1},
                {"month": "2025-06", "total": "70.00", "count": 1},
            ],
        )

        year_res = self.client.get(reverse("note-history"), {"year": "2026"})
        self.assertEqual(year_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(year_res.data["months"]), 2)
        self.assertEqual(year_res.data["months"][0]["month"], "2026-12")

    def test_history_invalid_params_return_400(self):
        self.client.force_authenticate(user=self.user_a)
        self.assertEqual(
            self.client.get(reverse("note-history"), {"year": "abc"}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get(reverse("note-history"), {"months": "0"}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_create_update_delete_and_negative_amount_allowed(self):
        self.client.force_authenticate(user=self.user_a)
        create_res = self.client.post(
            reverse("note-list"),
            {"title": "  Dinner  ", "using_date": "2026-12-15", "amount": "-20.25"},
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create_res.data["title"], "Dinner")
        self.assertEqual(create_res.data["amount"], "-20.25")
        note_id = create_res.data["id"]

        patch_res = self.client.patch(
            reverse("note-detail", args=[note_id]),
            {"amount": "70.00"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["amount"], "70.00")

        del_res = self.client.delete(reverse("note-detail", args=[note_id]))
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Note.objects.filter(id=note_id).exists())

    def test_blank_title_rejected(self):
        self.client.force_authenticate(user=self.user_a)
        response = self.client.post(
            reverse("note-list"),
            {"title": "   ", "using_date": "2026-12-15", "amount": "10.00"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_user_cannot_access_another_users_note(self):
        self.client.force_authenticate(user=self.user_a)
        detail_url = reverse("note-detail", args=[self.note_other_user.id])
        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.patch(detail_url, {"amount": "1.00"}, format="json").status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_404_NOT_FOUND)

    def test_bulk_delete_scoped_to_user(self):
        self.client.force_authenticate(user=self.user_a)
        url = reverse("note-bulk-delete")
        response = self.client.post(
            url,
            {"ids": [self.note_dec_1.id, self.note_dec_2.id, self.note_other_user.id]},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, {"deleted": 2})
        self.assertFalse(Note.objects.filter(id=self.note_dec_1.id).exists())
        self.assertFalse(Note.objects.filter(id=self.note_dec_2.id).exists())
        self.assertTrue(Note.objects.filter(id=self.note_other_user.id).exists())

    def test_bulk_delete_invalid_payloads_return_400(self):
        self.client.force_authenticate(user=self.user_a)
        url = reverse("note-bulk-delete")
        for payload in ({}, {"ids": []}, {"ids": "1,2"}, {"ids": ["abc"]}, {"ids": [True]}):
            response = self.client.post(url, payload, format="json")
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
