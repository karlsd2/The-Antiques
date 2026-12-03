import { useState, useEffect } from 'react';
import { Icon } from '../components/Icon';
import { money } from '../lib/utils';
import { supabase } from '../lib/supabase';
import type { Page, Product } from '../types';
import type { CartItem } from '../hooks/useCart';

const NAGA_CITY_BARANGAYS = [
  'Abella',
  'Bagumbayan Norte',
  'Bagumbayan Sur',
  'Balatas',
  'Calauag',
  'Cararayan',
  'Carolina',
  'Concepcion Grande',
  'Concepcion Pequeña',
  'Dayangdang',
  'Del Rosario',
  'Dinaga',
  'Igualdad Interior',
  'Lerma',
  'Liboton',
  'Mabolo',
  'Pacol',
  'Panicuason',
  'Peñafrancia',
  'Sabang',
  'San Felipe',
  'San Francisco (Pob.)',
  'San Isidro',
  'Santa Cruz',
  'Tabuco',
  'Tinago',
  'Triangulo',
];

export function Checkout({ items, cartItems, navigate, onSubmitOrder, isProcessing, buyNowProduct, setBuyNowProduct }: { items: Product[]; cartItems: CartItem[]; navigate: (page: Page) => void; onSubmitOrder: (formData: FormData, paymentMethod: string, gcashReferenceNumber: string) => Promise<void>; isProcessing: boolean; buyNowProduct?: Product | null; setBuyNowProduct?: (product: Product | null) => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'GCash'>('COD');
  const [gcashReferenceNumber, setGcashReferenceNumber] = useState('');
  const [gcashQrCodeUrl, setGcashQrCodeUrl] = useState<string>('');

  useEffect(() => {
    fetchGcashQrCode();
  }, []);

  async function fetchGcashQrCode() {
    try {
      const { data, error } = await supabase
        .from('payment_settings')
        .select('setting_value')
        .eq('setting_key', 'gcash_qr_code_url')
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching GCash QR code:', error);
      }

      setGcashQrCodeUrl(data?.setting_value || '');
    } catch (err) {
      console.error('Error fetching GCash QR code:', err);
    }
  }

  // Clear buyNowProduct when navigating away
  const handleNavigate = (page: Page) => {
    if (setBuyNowProduct) {
      setBuyNowProduct(null);
    }
    navigate(page);
  };

  // Calculate quantities from cartItems or buyNowProduct
  const itemsWithQuantities = items.map(item => {
    if (buyNowProduct) {
      return { ...item, quantity: 1 };
    }
    const cartItem = cartItems.find(ci => ci.product_id === item.id);
    return {
      ...item,
      quantity: cartItem?.quantity || 1
    };
  });

  const subtotal = itemsWithQuantities.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  // Shipping fee: configurable flat rate for Philippine orders (PHP)
  // TODO: Integrate with actual courier API for real-time rates
  const shippingCost = subtotal >= 5000 ? 0 : 150;
  const total = subtotal + shippingCost;

  const validateMobileNumber = (mobile: string): boolean => {
    const cleaned = mobile.replace(/\s/g, '');
    // Accept formats: 09XXXXXXXXX (11 digits) or +639XXXXXXXXX (13 digits)
    return /^09\d{9}$/.test(cleaned) || /^\+639\d{9}$/.test(cleaned);
  };

  const validatePostalCode = (postal: string): boolean => {
    const cleaned = postal.trim();
    // Philippine postal codes are 4 digits
    return /^\d{4}$/.test(cleaned);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});

    try {
      const formData = new FormData(e.currentTarget);

      // Validate product data before proceeding
      for (const item of itemsWithQuantities) {
        if (!item.name || item.price <= 0) {
          throw new Error(`"${item.name || 'Unknown product'}" has invalid data. Please remove it from your cart.`);
        }
        if (item.stock < item.quantity) {
          throw new Error(`Only ${item.stock} of "${item.name}" available. You requested ${item.quantity}.`);
        }
        if (item.status !== 'active') {
          throw new Error(`"${item.name}" is no longer available`);
        }
      }

      // Trim all values
      const email = (formData.get('email') as string)?.trim();
      const firstName = (formData.get('firstName') as string)?.trim();
      const lastName = (formData.get('lastName') as string)?.trim();
      const mobileNumber = (formData.get('mobileNumber') as string)?.trim();
      const houseNumber = (formData.get('houseNumber') as string)?.trim();
      const street = (formData.get('street') as string)?.trim();
      const additionalDetails = (formData.get('additionalDetails') as string)?.trim();
      const barangay = (formData.get('barangay') as string)?.trim();
      const cityMunicipality = 'Naga City';
      const province = 'Camarines Sur';
      const region = 'Region V (Bicol Region)';
      const postalCode = (formData.get('postalCode') as string)?.trim();

      const errors: Record<string, string> = {};

      // Validate required fields
      if (!email) errors.email = 'Email address is required';
      if (!firstName) errors.firstName = 'First name is required';
      if (!lastName) errors.lastName = 'Last name is required';
      if (!mobileNumber) {
        errors.mobileNumber = 'Mobile number is required';
      } else if (!validateMobileNumber(mobileNumber)) {
        errors.mobileNumber = 'Please enter a valid Philippine mobile number (e.g., 09123456789 or +639123456789)';
      }
      if (!houseNumber) errors.houseNumber = 'House/building number is required';
      if (!street) errors.street = 'Street name is required';
      if (!barangay) errors.barangay = 'Please select a barangay';
      if (!postalCode) {
        errors.postalCode = 'Postal code is required';
      } else if (!validatePostalCode(postalCode)) {
        errors.postalCode = 'Please enter a valid 4-digit Philippine postal code';
      }

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        throw new Error('Please fix the errors above');
      }

      // Update formData with trimmed values
      formData.set('email', email);
      formData.set('firstName', firstName);
      formData.set('lastName', lastName);
      formData.set('mobileNumber', mobileNumber);
      formData.set('houseNumber', houseNumber);
      formData.set('street', street);
      formData.set('additionalDetails', additionalDetails);
      formData.set('barangay', barangay);
      formData.set('cityMunicipality', cityMunicipality);
      formData.set('province', province);
      formData.set('region', region);
      formData.set('postalCode', postalCode);

      // Call the order creation handler passed from App.tsx
      await onSubmitOrder(formData, paymentMethod, gcashReferenceNumber);
      // Clear buyNowProduct after successful order
      if (setBuyNowProduct) {
        setBuyNowProduct(null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to place order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="checkout-page">
      <div className="checkout-form">
        <button className="back-link" onClick={() => handleNavigate(buyNowProduct ? "shop" : "cart")}>← {buyNowProduct ? "Return to shop" : "Return to cart"}</button>
        <span className="eyebrow">Secure checkout</span>
        <h1>Where should we<br /><em>send your find?</em></h1>
        {error && <div style={{ color: '#dc2626', marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#fef2f2', borderRadius: '4px' }}>{error}</div>}
        <form onSubmit={handleSubmit}>
          <h3>Contact</h3>
          <div className="form-grid">
            <label className="wide">
              Email address
              <input name="email" required type="email" placeholder="you@example.com" />
              {fieldErrors.email && <span style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>{fieldErrors.email}</span>}
            </label>
            <label>
              Mobile number
              <input name="mobileNumber" required type="tel" placeholder="09123456789" />
              {fieldErrors.mobileNumber && <span style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>{fieldErrors.mobileNumber}</span>}
            </label>
          </div>
          <h3>Shipping address</h3>
          <div className="form-grid">
            <label>
              First name
              <input name="firstName" required placeholder="Juan" />
              {fieldErrors.firstName && <span style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>{fieldErrors.firstName}</span>}
            </label>
            <label>
              Last name
              <input name="lastName" required placeholder="Dela Cruz" />
              {fieldErrors.lastName && <span style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>{fieldErrors.lastName}</span>}
            </label>
            <label>
              House / Building Number
              <input name="houseNumber" required placeholder="123" />
              {fieldErrors.houseNumber && <span style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>{fieldErrors.houseNumber}</span>}
            </label>
            <label className="wide">
              Street Name
              <input name="street" required placeholder="Main Street" />
              {fieldErrors.street && <span style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>{fieldErrors.street}</span>}
            </label>
            <label className="wide">
              Additional Details (Optional)
              <input name="additionalDetails" placeholder="Building A, Unit 5B, Near landmark" />
            </label>
            <label className="wide">
              Barangay
              <select name="barangay" required defaultValue="">
                <option value="">Select a barangay</option>
                {NAGA_CITY_BARANGAYS.map((barangay) => (
                  <option key={barangay} value={barangay}>{barangay}</option>
                ))}
              </select>
              {fieldErrors.barangay && <span style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>{fieldErrors.barangay}</span>}
            </label>
            <label>
              City / Municipality
              <input name="cityMunicipality" value="Naga City" disabled readOnly />
            </label>
            <label>
              Province
              <input name="province" value="Camarines Sur" disabled readOnly />
            </label>
            <label>
              Region
              <input name="region" value="Region V (Bicol Region)" disabled readOnly />
            </label>
            <label>
              Postal Code
              <input name="postalCode" required type="text" placeholder="4400" maxLength={4} />
              {fieldErrors.postalCode && <span style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>{fieldErrors.postalCode}</span>}
            </label>
          </div>
          <h3>Payment method</h3>
          <div className="payment-methods">
            <label className={`payment-option ${paymentMethod === 'COD' ? 'active' : ''}`}>
              <input
                type="radio"
                name="paymentMethod"
                value="COD"
                checked={paymentMethod === 'COD'}
                onChange={() => setPaymentMethod('COD')}
              />
              <span className="payment-option-content">
                <strong>Cash on Delivery</strong>
                <small>Pay when your order arrives</small>
              </span>
            </label>
            <label className={`payment-option ${paymentMethod === 'GCash' ? 'active' : ''}`}>
              <input
                type="radio"
                name="paymentMethod"
                value="GCash"
                checked={paymentMethod === 'GCash'}
                onChange={() => setPaymentMethod('GCash')}
              />
              <span className="payment-option-content">
                <div className="gcash-option">
                  <strong>GCash</strong>
                  <small>Pay via GCash e-wallet</small>
                </div>
              </span>
            </label>
          </div>
          {paymentMethod === 'GCash' && (
            <div className="gcash-payment-box">
              <div className="gcash-header">
                <strong>GCash Payment</strong>
                <span className="info-badge">Manual Payment</span>
              </div>
              {gcashQrCodeUrl ? (
                <div className="gcash-qr-display">
                  <img
                    src={gcashQrCodeUrl}
                    alt="GCash QR Code"
                    style={{
                      maxWidth: '250px',
                      border: '2px solid var(--line)',
                      borderRadius: '8px',
                      padding: '1rem',
                      backgroundColor: 'white',
                      display: 'block',
                      margin: '0 auto'
                    }}
                  />
                </div>
              ) : (
                <div className="gcash-qr-placeholder">
                  <Icon name="smartphone" size={48} />
                  <div className="qr-label">
                    <strong>QR Code Not Available</strong>
                    <small>Contact admin to set up GCash payment</small>
                  </div>
                </div>
              )}
              <div className="gcash-instructions">
                <h4>Payment Instructions:</h4>
                <ol>
                  <li>Open your GCash app</li>
                  <li>Scan the QR code above</li>
                  <li>Enter the amount: <strong>{money(total)}</strong></li>
                  <li>Complete the payment</li>
                  <li>Enter the reference number below</li>
                </ol>
              </div>
              <label className="wide">
                GCash Reference Number
                <input
                  type="text"
                  value={gcashReferenceNumber}
                  onChange={(e) => setGcashReferenceNumber(e.target.value)}
                  placeholder="Enter reference number from GCash"
                  maxLength={16}
                  required
                />
                <small>Enter the reference number from your GCash payment confirmation.</small>
              </label>
            </div>
          )}
          <button className="button primary wide-button" type="submit" disabled={loading || isProcessing}>{loading || isProcessing ? 'Processing...' : `Place order · ${money(total)}`} <Icon name="arrow" /></button>
        </form>
      </div>
      <aside className="checkout-summary">
        <h2>Your order</h2>
        {itemsWithQuantities.map((item) => (
          <div className="checkout-item" key={item.id}>
            <img src={item.images?.[0] || ''} alt="" />
            <div>
              <strong>{item.name}</strong>
              <span>{item.condition} · Qty {item.quantity}</span>
            </div>
            <b>{money(item.price * item.quantity)}</b>
          </div>
        ))}
        <hr />
        <div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
        <div><span>Shipping</span><strong>{shippingCost === 0 ? "Complimentary" : money(shippingCost)}</strong></div>
        <div className="total"><span>Total</span><strong>{money(total)}</strong></div>
        <p><Icon name="shield" /> Every order is protected by our authenticity and condition guarantee.</p>
      </aside>
    </main>
  );
}
