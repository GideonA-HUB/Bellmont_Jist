from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("customers", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="kycrecord",
            name="legal_full_name",
            field=models.CharField(blank=True, max_length=180),
        ),
        migrations.AddField(
            model_name="kycrecord",
            name="date_of_birth",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="kycrecord",
            name="nationality",
            field=models.CharField(blank=True, max_length=80),
        ),
        migrations.AddField(
            model_name="kycrecord",
            name="occupation",
            field=models.CharField(blank=True, max_length=120),
        ),
        migrations.AddField(
            model_name="kycrecord",
            name="residential_address",
            field=models.CharField(blank=True, max_length=255),
        ),
        migrations.AddField(
            model_name="kycrecord",
            name="issuing_country",
            field=models.CharField(blank=True, max_length=80),
        ),
        migrations.AddField(
            model_name="kycrecord",
            name="expiry_date",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="kycrecord",
            name="document_back",
            field=models.FileField(blank=True, upload_to="kyc/"),
        ),
        migrations.AddField(
            model_name="kycrecord",
            name="proof_of_address",
            field=models.FileField(blank=True, upload_to="kyc/"),
        ),
    ]
