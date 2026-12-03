import { useState, useEffect } from "react";
import { Icon } from "../../components/Icon";
import { supabase } from "../../lib/supabase";

export function PaymentSettings() {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetchQrCodeUrl();
  }, []);

  async function fetchQrCodeUrl() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('payment_settings')
        .select('setting_value')
        .eq('setting_key', 'gcash_qr_code_url')
        .single();

      if (error) throw error;
      setQrCodeUrl(data?.setting_value || "");
    } catch (err) {
      console.error('Error fetching QR code URL:', err);
      setError('Failed to load QR code settings');
    } finally {
      setLoading(false);
    }
  }

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      setError(null);
      setSuccess(null);

      // Validate file type
      if (!file.type.startsWith('image/')) {
        throw new Error('Please upload an image file');
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('File size must be less than 5MB');
      }

      // Upload to Supabase storage
      const fileExt = file.name.split('.').pop();
      const fileName = `gcash-qr-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('gcash-qr-codes')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('gcash-qr-codes')
        .getPublicUrl(filePath);

      // Update payment settings
      const { error: updateError } = await supabase
        .from('payment_settings')
        .update({ setting_value: publicUrl })
        .eq('setting_key', 'gcash_qr_code_url');

      if (updateError) throw updateError;

      setQrCodeUrl(publicUrl);
      setSuccess('GCash QR code updated successfully');

      // Delete old QR code if exists
      if (qrCodeUrl) {
        const oldFileName = qrCodeUrl.split('/').pop();
        if (oldFileName) {
          await supabase.storage
            .from('gcash-qr-codes')
            .remove([oldFileName]);
        }
      }
    } catch (err: any) {
      console.error('Error uploading QR code:', err);
      setError(err.message || 'Failed to upload QR code');
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveQrCode() {
    if (!qrCodeUrl) return;

    try {
      setUploading(true);
      setError(null);
      setSuccess(null);

      // Remove from storage
      const fileName = qrCodeUrl.split('/').pop();
      if (fileName) {
        const { error: deleteError } = await supabase.storage
          .from('gcash-qr-codes')
          .remove([fileName]);

        if (deleteError) {
          console.error('Error deleting old QR code:', deleteError);
        }
      }

      // Update payment settings to empty
      const { error: updateError } = await supabase
        .from('payment_settings')
        .update({ setting_value: '' })
        .eq('setting_key', 'gcash_qr_code_url');

      if (updateError) throw updateError;

      setQrCodeUrl('');
      setSuccess('GCash QR code removed successfully');
    } catch (err: any) {
      console.error('Error removing QR code:', err);
      setError(err.message || 'Failed to remove QR code');
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="inner-page">
      <div className="dashboard-title">
        <div>
          <span className="eyebrow">Admin Settings</span>
          <h1>Payment Settings</h1>
          <p>Configure GCash payment QR code for manual checkout.</p>
        </div>
      </div>

      {error && (
        <div style={{ color: '#dc2626', marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#fef2f2', borderRadius: '4px' }}>
          {error}
        </div>
      )}

      {success && (
        <div style={{ color: '#16a34a', marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#f0fdf4', borderRadius: '4px' }}>
          {success}
        </div>
      )}

      <section className="table-card">
        <h2>GCash QR Code</h2>
        <p>Upload your GCash QR code image. Buyers will scan this to make manual payments.</p>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>
        ) : (
          <div style={{ marginTop: '1.5rem' }}>
            {qrCodeUrl ? (
              <div style={{ marginBottom: '1.5rem' }}>
                <img
                  src={qrCodeUrl}
                  alt="GCash QR Code"
                  style={{
                    maxWidth: '300px',
                    border: '2px solid var(--line)',
                    borderRadius: '8px',
                    padding: '1rem',
                    backgroundColor: 'white'
                  }}
                />
                <div style={{ marginTop: '1rem' }}>
                  <button
                    className="button danger-outline"
                    onClick={handleRemoveQrCode}
                    disabled={uploading}
                  >
                    Remove QR Code
                  </button>
                </div>
              </div>
            ) : (
              <div style={{
                padding: '2rem',
                border: '2px dashed var(--line)',
                borderRadius: '8px',
                textAlign: 'center',
                backgroundColor: 'var(--cream)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Icon name="smartphone" size={48} />
                <p style={{ marginTop: '1rem', color: 'var(--ink-soft)' }}>
                  No QR code uploaded yet
                </p>
              </div>
            )}

            <div style={{ marginTop: '1.5rem' }}>
              <label>
                Upload New QR Code
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  style={{ marginTop: '0.5rem' }}
                />
                <small style={{ display: 'block', marginTop: '0.25rem', color: 'var(--ink-soft)' }}>
                  Accepted formats: JPG, PNG, GIF. Max size: 5MB
                </small>
              </label>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
