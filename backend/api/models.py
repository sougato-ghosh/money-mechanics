from django.db import models
from django.contrib.auth.models import User


class Note(models.Model):
    title = models.CharField(max_length=256)
    using_date = models.DateField()
    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notes")
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)

    class Meta:
        ordering = ["-using_date", "-id"]
        indexes = [
            models.Index(fields=["author", "-using_date"], name="note_author_date_idx"),
        ]

    def __str__(self):
        return f"{self.title} ({self.using_date}: {self.amount})"
