import calendar
from datetime import date
from decimal import Decimal

from django.contrib.auth.models import User
from django.db.models import Count, Sum
from django.db.models.functions import Coalesce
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
        return Response(
            {
                "month": month_str,
                "total": f"{aggregates['total']:.2f}",
                "count": aggregates["count"],
            }
        )


class CreateUserView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [AllowAny]
