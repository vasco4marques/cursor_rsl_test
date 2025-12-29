"""
Management command to archive paid invoices from the previous year.
This command should be run at the beginning of each year to archive
all paid invoices from the previous year.
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import datetime, timedelta
from invoices.models import Invoice, ClosedInvoice, InvoiceStatusKind


class Command(BaseCommand):
    help = 'Archive paid invoices from the previous year into ClosedInvoice table'

    def add_arguments(self, parser):
        parser.add_argument(
            '--year',
            type=int,
            help='Year to archive invoices from (defaults to previous year)',
        )
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Show what would be archived without actually archiving',
        )

    def handle(self, *args, **options):
        # Determine the year to archive
        now = timezone.now()
        if options['year']:
            archive_year = options['year']
        else:
            # Default to previous year
            archive_year = now.year - 1
        
        # Get all paid invoices from the specified year
        start_date = datetime(archive_year, 1, 1).date()
        end_date = datetime(archive_year, 12, 31).date()
        
        paid_invoices = Invoice.objects.filter(
            status=InvoiceStatusKind.PAID,
            paid_date__gte=start_date,
            paid_date__lte=end_date
        ).select_related('customer')
        
        count = paid_invoices.count()
        
        if count == 0:
            self.stdout.write(
                self.style.WARNING(
                    f'No paid invoices found for year {archive_year}'
                )
            )
            return
        
        self.stdout.write(
            f'Found {count} paid invoice(s) from year {archive_year}'
        )
        
        if options['dry_run']:
            self.stdout.write(
                self.style.WARNING('DRY RUN - No invoices will be archived')
            )
            for invoice in paid_invoices[:5]:  # Show first 5 as examples
                self.stdout.write(
                    f'  Would archive: Invoice #{invoice.id} - '
                    f'{invoice.customer.name} - Paid: {invoice.paid_date}'
                )
            if count > 5:
                self.stdout.write(f'  ... and {count - 5} more')
            return
        
        # Archive the invoices
        archived_count = 0
        for invoice in paid_invoices:
            # Check if already archived
            if invoice.status == InvoiceStatusKind.ARCHIVE:
                self.stdout.write(
                    self.style.WARNING(
                        f'Invoice #{invoice.id} already archived, skipping'
                    )
                )
                continue
            
            # Set invoice status to Archive
            invoice.status = InvoiceStatusKind.ARCHIVE
            invoice.save()
            
            # Also create ClosedInvoice entry for backup/audit trail
            if not ClosedInvoice.objects.filter(original_invoice_id=invoice.id).exists():
                closed_invoice = ClosedInvoice.objects.create(
                    customer=invoice.customer,
                    date_creation=invoice.creation_date,
                    date_approval=invoice.approval_date,
                    date_paid=invoice.paid_date,
                    date_deleted=None,  # Paid invoices are not deleted
                    total_value_without_vat=invoice.value,
                    total_value_with_vat=invoice.value_with_vat,
                    original_invoice_id=invoice.id,
                    archived_at=timezone.now()
                )
            
            archived_count += 1
        
        self.stdout.write(
            self.style.SUCCESS(
                f'Successfully archived {archived_count} invoice(s) from year {archive_year}'
            )
        )

