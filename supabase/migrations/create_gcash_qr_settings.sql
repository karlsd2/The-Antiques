-- Table to store GCash QR code settings
CREATE TABLE IF NOT EXISTS public.payment_settings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  setting_key TEXT UNIQUE NOT NULL,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- Insert default setting for GCash QR code URL
INSERT INTO public.payment_settings (setting_key, setting_value)
VALUES ('gcash_qr_code_url', '')
ON CONFLICT (setting_key) DO NOTHING;

-- Enable Row Level Security
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Only admins can update payment settings
CREATE POLICY "Admins can manage payment settings" ON public.payment_settings
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Everyone can read payment settings (for displaying QR code)
CREATE POLICY "Authenticated users can view payment settings" ON public.payment_settings
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- Add trigger to update updated_at timestamp
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_payment_settings_updated_at'
    AND tgrelid = 'public.payment_settings'::regclass
  ) THEN
    CREATE TRIGGER update_payment_settings_updated_at
      BEFORE UPDATE ON public.payment_settings
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$;
