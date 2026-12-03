-- Create storage bucket for GCash QR code images
INSERT INTO storage.buckets (id, name, public)
VALUES ('gcash-qr-codes', 'gcash-qr-codes', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- RLS Policies for storage bucket
-- Only admins can upload
CREATE POLICY "Admins can upload GCash QR codes"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'gcash-qr-codes'
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Only admins can update/delete
CREATE POLICY "Admins can manage GCash QR codes"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'gcash-qr-codes'
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "Admins can delete GCash QR codes"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'gcash-qr-codes'
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Everyone can view GCash QR codes (public bucket)
CREATE POLICY "Public can view GCash QR codes"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'gcash-qr-codes');
