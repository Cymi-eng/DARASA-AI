
from django.db import transaction, IntegrityError
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from ..models import FeeLedgerEntry, FeePayment


def _get_callback_item(metadata, item_name):
    for item in metadata or []:
        if item.get("Name") == item_name:
            return item.get("Value")

    return None


@csrf_exempt
@api_view(["POST"])
@permission_classes([AllowAny])
def mpesa_callback(request):
    """
    Process M-Pesa STK Push callbacks.

    Successful payments are confirmed and recorded in the
    fee ledger exactly once.

    A delayed failed callback cannot downgrade a confirmed
    payment.
    """

    body = request.data or {}

    stk_callback = (
        body.get("Body", {})
        .get("stkCallback", {})
    )

    checkout_request_id = stk_callback.get(
        "CheckoutRequestID"
    )

    merchant_request_id = stk_callback.get(
        "MerchantRequestID"
    )

    result_code = stk_callback.get("ResultCode")

    result_description = stk_callback.get(
        "ResultDesc",
        "",
    )

    if not checkout_request_id or result_code is None:
        return Response(
            {
                "ResultCode": 1,
                "ResultDesc": "Invalid M-Pesa callback data.",
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        result_code = int(result_code)
    except (TypeError, ValueError):
        return Response(
            {
                "ResultCode": 1,
                "ResultDesc": "Invalid transaction result code.",
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    callback_metadata = (
        stk_callback.get("CallbackMetadata", {})
        .get("Item", [])
    )

    receipt_number = _get_callback_item(
        callback_metadata,
        "MpesaReceiptNumber",
    )

    phone_number = _get_callback_item(
        callback_metadata,
        "PhoneNumber",
    )

    with transaction.atomic():
        try:
            payment = (
                FeePayment.objects
                .select_for_update()
                .select_related("student")
                .get(
                    checkout_request_id=checkout_request_id
                )
            )
        except FeePayment.DoesNotExist:
            return Response(
                {
                    "ResultCode": 1,
                    "ResultDesc": "Payment transaction not found.",
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        # Never allow a failed callback to downgrade
        # an already confirmed payment.
        if payment.status == "CONFIRMED":
            return Response(
                {
                    "ResultCode": 0,
                    "ResultDesc": "Payment already confirmed.",
                },
                status=status.HTTP_200_OK,
            )

        if merchant_request_id:
            payment.merchant_request_id = merchant_request_id

        if result_code == 0:
            if not receipt_number:
                return Response(
                    {
                        "ResultCode": 1,
                        "ResultDesc": (
                            "Successful callback is missing "
                            "the M-Pesa receipt number."
                        ),
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            receipt_number = str(receipt_number)

            # Prevent one M-Pesa receipt from being assigned
            # to two different payments.
            duplicate_receipt = FeePayment.objects.filter(
                transaction_id=receipt_number
            ).exclude(pk=payment.pk).exists()

            if duplicate_receipt:
                return Response(
                    {
                        "ResultCode": 1,
                        "ResultDesc": (
                            "This M-Pesa receipt is already "
                            "associated with another payment."
                        ),
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            payment.status = "CONFIRMED"
            payment.mpesa_receipt_number = receipt_number
            payment.transaction_id = receipt_number
            payment.failure_reason = ""

            if phone_number:
                payment.phone_number = str(phone_number)

            if payment.paid_at is None:
                payment.paid_at = timezone.now()

            try:
                payment.save(
                    update_fields=[
                        "status",
                        "mpesa_receipt_number",
                        "transaction_id",
                        "merchant_request_id",
                        "phone_number",
                        "failure_reason",
                        "paid_at",
                        "updated_at",
                    ]
                )
            except IntegrityError:
                return Response(
                    {
                        "ResultCode": 1,
                        "ResultDesc": (
                            "The M-Pesa receipt could not be "
                            "uniquely assigned."
                        ),
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            # Create the payment ledger entry once.
            ledger_entry = FeeLedgerEntry.objects.filter(
                payment=payment,
                entry_type="PAYMENT",
            ).first()

            if ledger_entry is None:
                FeeLedgerEntry.objects.create(
                    payment=payment,
                    student=payment.student,
                    entry_type="PAYMENT",
                    amount=payment.amount,
                    reference=receipt_number,
                    description="Confirmed M-Pesa school fee payment.",
                )

        else:
            # Only pending payments can be marked failed.
            if payment.status == "PENDING":
                payment.status = "FAILED"
                payment.failure_reason = (
                    result_description
                    or "M-Pesa transaction failed."
                )

                payment.save(
                    update_fields=[
                        "status",
                        "failure_reason",
                        "merchant_request_id",
                        "updated_at",
                    ]
                )

    return Response(
        {
            "ResultCode": 0,
            "ResultDesc": "Callback processed successfully.",
        },
        status=status.HTTP_200_OK,
    )
