from django.db import migrations


def sync_profile_status(apps, schema_editor):
    """Repair profiles whose latest KYC record was decided in administration but never copied over."""
    CustomerProfile = apps.get_model("customers", "CustomerProfile")
    KYCRecord = apps.get_model("customers", "KYCRecord")
    for profile in CustomerProfile.objects.filter(kyc_status="pending"):
        latest = KYCRecord.objects.filter(profile=profile).order_by("-created_at", "-id").first()
        if latest is not None and latest.status in ("verified", "rejected"):
            profile.kyc_status = latest.status
            profile.save(update_fields=["kyc_status"])


class Migration(migrations.Migration):
    dependencies = [("customers", "0002_kyc_details")]

    operations = [migrations.RunPython(sync_profile_status, migrations.RunPython.noop)]
