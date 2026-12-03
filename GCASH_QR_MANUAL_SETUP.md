# Manual GCash QR Code Payment System - Setup Guide

## Overview

This system allows buyers to scan a GCash QR code uploaded by the admin and complete payments manually. The buyer enters their GCash reference number after payment, which is stored with the order for verification.

## What Was Implemented

### 1. Database Tables Created

**payment_settings table** (`create_gcash_qr_settings.sql`):
- Stores the GCash QR code image URL
- Admin-only access for updates
- Public read access for displaying QR code to buyers

**Storage bucket** (`create_gcash_qr_storage.sql`):
- `gcash-qr-codes` bucket for storing QR code images
- Admin-only upload permissions
- Public read permissions for displaying images

### 2. Admin Payment Settings Page
- New page at `/admin-payment-settings`
- Allows admin to upload GCash QR code image
- Supports JPG, PNG, GIF formats (max 5MB)
- Can remove and replace QR code
- Displays current QR code preview

### 3. Checkout Updates
- Removed PayMongo integration
- Displays admin-uploaded QR code for GCash payments
- Restored manual reference number input (required)
- Shows clear payment instructions
- COD functionality preserved unchanged

### 4. Navigation Updates
- Added "Payment Settings" to admin navigation
- Added `admin-payment-settings` to page routing

## Required Setup Steps

### Step 1: Run Database Migrations

Run the new migrations to create the payment settings table and storage bucket:

```bash
supabase db push
```

Or apply manually via Supabase SQL Editor:
```sql
-- Run the contents of supabase/migrations/create_gcash_qr_settings.sql
-- Run the contents of supabase/migrations/create_gcash_qr_storage.sql
```

### Step 2: Create Storage Bucket in Supabase

If the migration doesn't create the bucket automatically:
1. Go to your Supabase project dashboard
2. Click **Storage** in the left sidebar
3. Click **New bucket**
4. Name it: `gcash-qr-codes`
5. Make it **Public**
6. Click **Create bucket**

### Step 3: Upload GCash QR Code

1. Log in as an admin user
2. Navigate to **Payment Settings** in the navigation
3. Click **Choose File** to upload your GCash QR code image
4. The QR code will be displayed on the checkout page for buyers

### Step 4: Test the Payment Flow

1. Add items to cart as a buyer
2. Proceed to checkout
3. Select **GCash** as payment method
4. The admin-uploaded QR code will be displayed
5. Scan the QR code with GCash app and complete payment
6. Enter the reference number from GCash
7. Submit the order

## How It Works

### For Admins:
1. Go to Payment Settings page
2. Upload your GCash QR code (merchant QR from GCash app)
3. Buyers will see this QR code at checkout
4. Can update/remove QR code anytime

### For Buyers:
1. Select GCash at checkout
2. Scan the displayed QR code with GCash app
3. Complete payment in GCash
4. Enter the reference number from GCash payment confirmation
5. Submit order with reference number

### Order Processing:
- Orders are created with `payment_method: 'GCash'`
- `gcash_reference_number` is stored with the order
- Admin can verify payments by checking reference numbers in GCash
- Seller earnings are credited when order is delivered (no payment verification required for manual payments)

## Important Notes

### Security Considerations:
- This is a manual payment system - no automatic payment verification
- Admin must manually verify GCash reference numbers
- Reference numbers should be cross-checked with GCash merchant dashboard
- Consider implementing a verification workflow in the future

### Storage:
- QR code images are stored in Supabase Storage (`gcash-qr-codes` bucket)
- Public bucket allows images to be displayed without authentication
- Old QR codes are automatically deleted when new ones are uploaded

### Payment Verification:
- Reference numbers are stored with orders for manual verification
- No webhook or automatic payment confirmation
- Admin should verify payments before marking orders as "Shipped"
- Consider adding a payment verification status field in the future

## Future Enhancements (Optional)

1. **Payment Verification Status**: Add a field to track if admin has verified the GCash payment
2. **Bulk Verification**: Add admin feature to verify multiple orders at once
3. **Auto-verification**: Integrate with GCash API for automatic reference number verification (if available)
4. **Payment History**: Add payment history section to order details
5. **Multiple Payment Methods**: Add support for other e-wallets (Maya, etc.)

## Troubleshooting

### QR Code Not Displaying:
- Check that storage bucket exists in Supabase
- Verify RLS policies allow public read access
- Check browser console for image loading errors
- Ensure QR code URL is saved in payment_settings table

### Cannot Upload QR Code:
- Verify user has admin role in profiles table
- Check RLS policies on payment_settings table
- Verify storage bucket upload permissions
- Check file size is under 5MB

### Storage Bucket Creation Issues:
- If migration fails, create bucket manually in Supabase Dashboard
- Ensure bucket is named exactly `gcash-qr-codes`
- Make bucket public for image display
- Set RLS policies as defined in migration

## Support

For issues with:
- **Supabase Storage**: Check Supabase documentation
- **GCash Merchant Account**: Contact GCash support
- **This Integration**: Review code and logs for errors
