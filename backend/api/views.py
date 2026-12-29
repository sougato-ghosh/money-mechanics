import calendar
from datetime import date
from decimal import Decimal

from django.contrib.auth.models import User
from django.db.models import Case, CharField, Count, Sum, Value, When
from django.db.models.functions import Coalesce, TruncMonth
from rest_framework import generics, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Note
from .serializers import NoteSerializer, UserSerializer


def _parse_month_param(month_str: str) -> tuple[date, date]:
    """Parse YYYY-MM into inclusive (start_date, end_date) bounds."""
    try:
        parts = month_str.split("-")
        if len(parts) != 2 or len(parts[0]) != 4 or len(parts[1]) != 2:
            raise ValueError
        year = int(parts[0])
        month = int(parts[1])
        last_day = calendar.monthrange(year, month)[1]
        return date(year, month, 1), date(year, month, last_day)
    except (ValueError, calendar.IllegalMonthError):
        raise ValidationError({"month": "Invalid month format. Expected YYYY-MM."})


def _subtract_months(ref: date, count: int) -> date:
    """Return the first day of the month (count - 1) months before ref's month."""
    total_months = ref.year * 12 + (ref.month - 1) - (count - 1)
    year, month_zero = divmod(total_months, 12)
    return date(year, month_zero + 1, 1)


def _category_expression():
    return Case(
        When(title__iexact="Lunch", then=Value("Lunch")),
        When(title__iexact="Dinner", then=Value("Dinner")),
        When(title__iexact="Transport", then=Value("Transport")),
        default=Value("Others"),
        output_field=CharField(),
    )


class HealthCheckView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"status": "ok"})


class NoteViewSet(viewsets.ModelViewSet):
    serializer_class = NoteSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Note.objects.filter(author=self.request.user)
        month_str = self.request.query_params.get("month")
        if month_str:
            start_date, end_date = _parse_month_param(month_str)
            queryset = queryset.filter(using_date__range=(start_date, end_date))
        return queryset

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        month_str = request.query_params.get("month")
        queryset = self.get_queryset()
        aggregates = queryset.aggregate(
            total=Coalesce(Sum("amount"), Decimal("0.00")),
            count=Count("id"),
        )
        category_rows = (
            queryset.annotate(category=_category_expression())
            .values("category")
            .annotate(
                total=Coalesce(Sum("amount"), Decimal("0.00")),
                count=Count("id"),
            )
            .order_by("-total", "category")
        )
        categories = [
            {
                "category": row["category"],
                "total": f"{row['total']:.2f}",
                "count": row["count"],
            }
            for row in category_rows
        ]
        return Response(
            {
                "month": month_str,
                "total": f"{aggregates['total']:.2f}",
                "count": aggregates["count"],
                "categories": categories,
            }
        )

    @action(detail=False, methods=["get"])
    def history(self, request):
        base_qs = Note.objects.filter(author=request.user)
        available_years = [
            d.year for d in base_qs.dates("using_date", "year", order="DESC")
        ]

        show_all = request.query_params.get("all", "").strip().lower() in (
            "true",
            "1",
            "yes",
        )
        year_param = request.query_params.get("year")
        months_param = request.query_params.get("months")

        queryset = base_qs
        if year_param:
            try:
                year = int(year_param)
                if year < 1900 or year > 9999:
                    raise ValueError
            except ValueError:
                raise ValidationError({"year": "Invalid year. Expected YYYY."})
            queryset = queryset.filter(using_date__year=year)
        elif not show_all:
            months_count = 12
            if months_param is not None:
                try:
                    months_count = int(months_param)
                    if months_count < 1 or months_count > 120:
                        raise ValueError
                except ValueError:
                    raise ValidationError(
                        {"months": "Invalid months value. Expected integer 1-120."}
                    )
            start_date = _subtract_months(date.today(), months_count)
            queryset = queryset.filter(using_date__gte=start_date)

        rows = (
            queryset.annotate(month=TruncMonth("using_date"))
            .values("month")
            .annotate(
                total=Coalesce(Sum("amount"), Decimal("0.00")),
                count=Count("id"),
            )
            .order_by("-month")
        )

        months_data = [
            {
                "month": row["month"].strftime("%Y-%m"),
                "total": f"{row['total']:.2f}",
                "count": row["count"],
            }
            for row in rows
            if row["month"] is not None
        ]

        return Response(
            {
                "months": months_data,
                "available_years": available_years,
            }
        )

    @action(detail=False, methods=["post"], url_path="bulk-delete")
    def bulk_delete(self, request):
        ids = request.data.get("ids")
        if (
            not isinstance(ids, list)
            or len(ids) == 0
            or not all(isinstance(i, int) and not isinstance(i, bool) for i in ids)
        ):
            raise ValidationError(
                {"ids": "Expected a non-empty list of integer note IDs."}
            )

        deleted_count, _ = Note.objects.filter(
            author=request.user, id__in=ids
        ).delete()
        return Response({"deleted": deleted_count})


class CreateUserView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [AllowAny]
