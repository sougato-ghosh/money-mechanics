from django.contrib import admin

from .models import Note


@admin.register(Note)
class NoteAdmin(admin.ModelAdmin):
    list_display = ("title", "amount", "using_date", "author")
    list_filter = ("using_date", "author")
    search_fields = ("title", "author__username")
    ordering = ("-using_date", "-id")
