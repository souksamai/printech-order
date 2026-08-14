import React, { useState, useEffect } from 'react';
import { Product, OrderItem, Order, UserProfile } from '../types';
import { getProducts, addOrder, getOrders, addProduct } from '../firebase';
import BarcodeScannerModal from './BarcodeScannerModal';
import { 
  User, 
  Phone, 
  MapPin, 
  Plus, 
  Minus, 
  Trash2, 
  ShoppingCart, 
  Truck, 
  Check, 
  AlertTriangle,
  Sparkles,
  Clipboard,
  CreditCard,
  Image as ImageIcon,
  X,
  PackagePlus,
  Tag,
  Edit3,
  Camera,
  Barcode
} from 'lucide-react';

interface NewOrderProps {
  userId: string;
  userProfile?: UserProfile | null;
  onNavigate: (tab: string) => void;
}

export default function NewOrder({ userId, userProfile, onNavigate }: NewOrderProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Form Fields
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [shippingCompany, setShippingCompany] = useState('Anousith Express');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'transfer'>('cod');
  const [paymentStatusChoice, setPaymentStatusChoice] = useState<'paid' | 'cod' | 'unpaid'>('cod');
  const [paymentSlip, setPaymentSlip] = useState('');

  // Autocomplete states
  const [existingOrders, setExistingOrders] = useState<Order[]>([]);
  const [autofilledPhone, setAutofilledPhone] = useState('');
  const [matchedCustomer, setMatchedCustomer] = useState<{name: string, address: string} | null>(null);

  // Autofill Helper states
  const [rawPasteText, setRawPasteText] = useState('');

  const demoPresets = [
    {
      shortName: 'ສົມພອນ (ວຽງຈັນ)',
      name: 'ທ້າວ ສົມພອນ ແກ້ວມະນີ',
      phone: '02099881122',
      address: 'ບ້ານ ໂພນທັນ, ເມືອງ ໄຊເສດຖາ, ນະຄອນຫຼວງວຽງຈັນ'
    },
    {
      shortName: 'ມີນາ (ຫຼວງພະບາງ)',
      name: 'ນາງ ມີນາ ວັນນະວົງ',
      phone: '02055443322',
      address: 'ບ້ານ ແຂງຫານ, ເມືອງ ແລະ ແຂວງ ຫຼວງພະບາງ'
    },
    {
      shortName: 'ບຸນມີ (ສະຫວັນນະເຂດ)',
      name: 'ທ້າວ ບຸນມີ ໄຊຍະເສນ',
      phone: '02022334455',
      address: 'ບ້ານ ສະໜາມໄຊ, ເມືອງ ໄກສອນ ພົມວິຫານ, ແຂວງ ສະຫວັນນະເຂດ'
    }
  ];

  const handleSmartParse = (text: string) => {
    if (!text.trim()) {
      setFormError('ກະລຸນາວາງຂໍ້ຄວາມກ່ອນວິເຄາະ');
      return;
    }
    setFormError(null);

    // 1. Detect Phone Number (any sequence of 7 to 12 digits, ignoring spaces, dashes, parentheses)
    const phoneCandidates = text.match(/(?:\+?856)?\s?\(?[0-9]{1,4}\)?[\s\-\/]?[0-9]{3,4}[\s\-\/]?[0-9]{3,4}/g) || [];
    let detectedPhone = '';
    let phoneRawMatch = '';

    // If regex didn't find anything, fallback to searching for any consecutive digit groups
    const searchSequence = phoneCandidates.length > 0 ? phoneCandidates : (text.match(/[0-9\s\-\+\(\)]{7,15}/g) || []);

    for (const candidate of searchSequence) {
      const digits = candidate.replace(/\D/g, '');
      if (digits.length >= 7 && digits.length <= 12) {
        detectedPhone = digits;
        phoneRawMatch = candidate;
        break;
      }
    }

    // Format Lao phone number nicely
    if (detectedPhone) {
      if (detectedPhone.startsWith('856')) {
        detectedPhone = '0' + detectedPhone.slice(3);
      }
      else if (detectedPhone.length === 8) {
        detectedPhone = '020' + detectedPhone;
      }
      else if (detectedPhone.length === 7) {
        detectedPhone = '030' + detectedPhone;
      }
      else if (detectedPhone.length === 10 && (detectedPhone.startsWith('20') || detectedPhone.startsWith('30'))) {
        detectedPhone = '0' + detectedPhone;
      }
    }

    // Remove the detected phone number from the text to parse name & address
    let cleanText = text;
    if (phoneRawMatch) {
      cleanText = cleanText.replace(phoneRawMatch, ' ');
    }

    // 2. Separate Name and Address
    const segments = cleanText.split(/[\n,;\t]/).map(s => s.trim()).filter(Boolean);
    
    let detectedName = '';
    let detectedAddress = '';

    // List of Lao and English address keywords/markers
    const addressKeywords = [
      'ບ້ານ', 'ບ.', 'ເມືອງ', 'ມ.', 'ແຂວງ', 'ຂ.', 'ນະຄອນ', 'ນລ', 'ຮ່ອມ', 'ຖະໜົນ', 'ຫຼັກ', 'ກມ', 'ຕູ້ປນ',
      'ban', 'muang', 'meuang', 'district', 'province', 'vientiane', 'pakse', 'luangprabang', 'savannakhet',
      'ວຽງຈັນ', 'ຫຼວງພະບາງ', 'ສະຫວັນນະເຂດ', 'ຈຳປາສັກ', 'ຄຳມ່ວນ', 'ບໍລິຄຳໄຊ', 'ອຸດົມໄຊ', 'ຫຼວງນ້ຳທາ',
      'ຜົ້ງສາລີ', 'ຫົວພັນ', 'ຊຽງຂວາງ', 'ໄຊຍະບູລີ', 'ວຽງຈັນ', 'ສາລະວັນ', 'ເຊກອງ', 'ອັດຕະປື', 'ໄຊສົມບູນ'
    ];

    if (segments.length > 1) {
      detectedName = segments[0];
      detectedAddress = segments.slice(1).join(', ');
    } else if (segments.length === 1) {
      const tokens = segments[0].split(/\s+/).filter(Boolean);
      
      if (tokens.length > 0) {
        let addressStartIndex = -1;
        for (let i = 0; i < tokens.length; i++) {
          const lowerToken = tokens[i].toLowerCase();
          const matchesKeyword = addressKeywords.some(keyword => lowerToken.includes(keyword));
          if (matchesKeyword) {
            addressStartIndex = i;
            break;
          }
        }

        if (addressStartIndex !== -1) {
          if (addressStartIndex === 0) {
            detectedName = tokens[0];
            detectedAddress = tokens.slice(1).join(' ');
          } else {
            detectedName = tokens.slice(0, addressStartIndex).join(' ');
            detectedAddress = tokens.slice(addressStartIndex).join(' ');
          }
        } else {
          if (tokens.length === 1) {
            detectedName = tokens[0];
          } else if (tokens.length === 2) {
            detectedName = tokens.join(' ');
          } else if (tokens.length === 3) {
            detectedName = tokens.slice(0, 2).join(' ');
            detectedAddress = tokens[2];
          } else {
            detectedName = tokens.slice(0, 2).join(' ');
            detectedAddress = tokens.slice(2).join(' ');
          }
        }
      }
    }

    if (detectedName) setCustomerName(detectedName);
    if (detectedPhone) setCustomerPhone(detectedPhone);
    if (detectedAddress) setCustomerAddress(detectedAddress);
    
    setSuccessMessage('ວິເຄາະ ແລະ ປ້ອນຂໍ້ມູນລູກຄ້າອັດຕະໂນມັດສຳເລັດແລ້ວ!');
    setRawPasteText('');
    setTimeout(() => setSuccessMessage(null), 2500);
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setFormError('ຂະໜາດຮູບພາບໃຫຍ່ເກີນໄປ (ຈຳກັດບໍ່ເກີນ 2MB)');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setPaymentSlip(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Cart/Items State
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedQuantity, setSelectedQuantity] = useState(1);

  // Add Product Mode State ('stock' | 'custom')
  const [productAddMode, setProductAddMode] = useState<'stock' | 'custom'>('stock');

  // Custom Product Inputs
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState<number | ''>('');
  const [customQuantity, setCustomQuantity] = useState<number>(1);
  const [saveToCatalog, setSaveToCatalog] = useState(false);

  // Cart Price Editing State
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceVal, setEditingPriceVal] = useState<string>('');

  // Discount state
  const [discount, setDiscount] = useState<number | ''>('');

  // Barcode Scanner states
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [quickBarcode, setQuickBarcode] = useState('');

  // UI Status
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Barcode Scan Handler to auto-add item to cart
  const handleBarcodeScanAdd = (scannedCode: string) => {
    const code = scannedCode.trim();
    if (!code) {
      setFormError('ກະລຸນາປ້ອນ ຫຼື ສະແກນລະຫັດ Barcode');
      return;
    }

    // Search product matching barcode or SKU
    const product = products.find(p => 
      (p.barcode && p.barcode.trim().toLowerCase() === code.toLowerCase()) ||
      (p.sku && p.sku.trim().toLowerCase() === code.toLowerCase())
    );

    if (!product) {
      setFormError(`ບໍ່ພົບສິນຄ້າທີ່ມີລະຫັດ Barcode ຫຼື SKU: "${code}" ໃນລະບົບ!`);
      return;
    }

    if (product.stock <= 0) {
      setFormError(`ສິນຄ້າ "${product.name}" ໝົດສະຕັອກແລ້ວ!`);
      return;
    }

    setFormError(null);

    const existingIndex = cart.findIndex(item => item.productId === product.id);
    if (existingIndex !== -1) {
      const updatedCart = [...cart];
      const newQty = updatedCart[existingIndex].quantity + 1;

      if (newQty > product.stock) {
        setFormError(`ຈຳນວນລວມໃນຕະກ້າສຳລັບ "${product.name}" ເກີນສະຕັອກທີ່ມີ (ມີພຽງ ${product.stock} ຊິ້ນ)`);
        return;
      }

      updatedCart[existingIndex].quantity = newQty;
      setCart(updatedCart);
    } else {
      setCart([
        ...cart,
        {
          productId: product.id,
          productName: product.name,
          price: product.price,
          quantity: 1
        }
      ]);
    }

    setSelectedProductId(product.id);
    setSuccessMessage(`ເພີ່ມ "${product.name}" ເຂົ້າຕະກ້າແລ້ວ! (Barcode: ${code})`);
    setTimeout(() => setSuccessMessage(null), 3000);
    setQuickBarcode('');
  };

  useEffect(() => {
    async function loadData() {
      try {
        const [prodList, orderList] = await Promise.all([
          getProducts(userId),
          getOrders(userId)
        ]);
        setProducts(prodList.filter(p => p.stock > 0)); // Only show in-stock products
        if (prodList.length > 0) {
          setSelectedProductId(prodList[0].id);
        }
        setExistingOrders(orderList);
      } catch (err) {
        console.error('Error loading data for NewOrder:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [userId]);

  // Autocomplete existing customer logic by phone number
  useEffect(() => {
    const cleanPhoneInput = customerPhone.replace(/\D/g, '');
    if (cleanPhoneInput.length < 7) {
      setMatchedCustomer(null);
      return;
    }

    // Find the latest order with a matching phone number
    const match = existingOrders.find(order => {
      const orderPhoneClean = order.customerPhone.replace(/\D/g, '');
      if (!orderPhoneClean) return false;
      
      const norm1 = cleanPhoneInput.startsWith('020') ? cleanPhoneInput.slice(3) : (cleanPhoneInput.startsWith('20') ? cleanPhoneInput.slice(2) : cleanPhoneInput);
      const norm2 = orderPhoneClean.startsWith('020') ? orderPhoneClean.slice(3) : (orderPhoneClean.startsWith('20') ? orderPhoneClean.slice(2) : orderPhoneClean);
      
      return norm1 === norm2 && norm1.length >= 7;
    });

    if (match) {
      setMatchedCustomer({
        name: match.customerName,
        address: match.customerAddress
      });

      // Automatically autofill if we haven't autofilled for this exact clean phone number sequence yet
      if (autofilledPhone !== cleanPhoneInput) {
        setCustomerName(match.customerName);
        setCustomerAddress(match.customerAddress);
        setAutofilledPhone(cleanPhoneInput);
        
        // Show a brief success message
        setSuccessMessage(`ດຶງຂໍ້ມູນລູກຄ້າເກົ່າອັດຕະໂນມັດ: "${match.customerName}"`);
        setTimeout(() => setSuccessMessage(null), 2500);
      }
    } else {
      setMatchedCustomer(null);
    }
  }, [customerPhone, existingOrders, autofilledPhone]);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('lo-LA', { style: 'currency', currency: 'LAK', maximumFractionDigits: 0 }).format(price);
  };

  const handleAddToCart = () => {
    if (!selectedProductId) return;

    const product = products.find(p => p.id === selectedProductId);
    if (!product) return;

    if (selectedQuantity > product.stock) {
      setFormError(`ຈຳນວນທີ່ເລືອກຫຼາຍກວ່າຈຳນວນສິນຄ້າທີ່ມີໃນຄັງ (ມີພຽງ ${product.stock} ຊິ້ນ)`);
      return;
    }

    setFormError(null);

    const existingIndex = cart.findIndex(item => item.productId === selectedProductId);
    if (existingIndex !== -1) {
      const updatedCart = [...cart];
      const newQty = updatedCart[existingIndex].quantity + selectedQuantity;
      
      if (newQty > product.stock) {
        setFormError(`ຈຳນວນລວມໃນຕະກ້າຫຼາຍກວ່າຈຳນວນສິນຄ້າທີ່ມີໃນຄັງ (ມີພຽງ ${product.stock} ຊິ້ນ)`);
        return;
      }

      updatedCart[existingIndex].quantity = newQty;
      setCart(updatedCart);
    } else {
      setCart([
        ...cart,
        {
          productId: product.id,
          productName: product.name,
          price: product.price,
          quantity: selectedQuantity
        }
      ]);
    }

    // Reset qty selector
    setSelectedQuantity(1);
  };

  const handleAddCustomProduct = async () => {
    if (!customName.trim()) {
      setFormError('ກະລຸນາປ້ອນຊື່ສິນຄ້າ');
      return;
    }
    const numPrice = typeof customPrice === 'number' ? customPrice : (parseFloat(customPrice as string) || 0);
    if (numPrice < 0) {
      setFormError('ລາຄາສິນຄ້າຕ້ອງບໍ່ຕ່ຳກວ່າ 0 ກີບ');
      return;
    }
    const qty = Math.max(1, customQuantity || 1);

    setFormError(null);

    let productId = `custom_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Save to catalog if checked
    if (saveToCatalog) {
      try {
        const created = await addProduct({
          name: customName.trim(),
          price: numPrice,
          stock: 99,
          sku: `CUSTOM-${Math.floor(1000 + Math.random() * 9000)}`,
          description: 'ສິນຄ້າເພີ່ມດ່ວນຈາກໜ້າສ້າງອໍເດີ'
        }, userId);
        productId = created.id;
        const freshProds = await getProducts(userId);
        setProducts(freshProds.filter(p => p.stock > 0));
      } catch (err) {
        console.warn('Could not save product to catalog, added to cart directly:', err);
      }
    }

    // Check if custom product with same name and price already in cart
    const existingIndex = cart.findIndex(item => item.productName.toLowerCase() === customName.trim().toLowerCase() && item.price === numPrice);
    if (existingIndex !== -1) {
      const updatedCart = [...cart];
      updatedCart[existingIndex].quantity += qty;
      setCart(updatedCart);
    } else {
      setCart([
        ...cart,
        {
          productId,
          productName: customName.trim(),
          price: numPrice,
          quantity: qty,
          isCustom: true
        }
      ]);
    }

    // Reset custom form fields
    setCustomName('');
    setCustomPrice('');
    setCustomQuantity(1);
    setSaveToCatalog(false);

    setSuccessMessage(`ເພີ່ມສິນຄ້າ "${customName.trim()}" ລົງໃນຕະກ້າສຳເລັດ!`);
    setTimeout(() => setSuccessMessage(null), 2000);
  };

  const handleStartEditPrice = (item: OrderItem) => {
    setEditingPriceId(item.productId);
    setEditingPriceVal(item.price.toString());
  };

  const handleSavePrice = (productId: string) => {
    const parsed = parseFloat(editingPriceVal);
    if (isNaN(parsed) || parsed < 0) {
      setFormError('ລາຄາຕ້ອງເປັນຕົວເລກ ແລະ ບໍ່ຫຼຸດ 0');
      return;
    }
    setCart(cart.map(item => item.productId === productId ? { ...item, price: parsed } : item));
    setEditingPriceId(null);
    setEditingPriceVal('');
    setFormError(null);
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    const product = products.find(p => p.id === productId);
    if (!product) {
      // Custom item without product stock constraint
      const updatedCart = cart.map(item => {
        if (item.productId === productId) {
          const newQty = item.quantity + delta;
          if (newQty <= 0) return null;
          return { ...item, quantity: newQty };
        }
        return item;
      }).filter(Boolean) as OrderItem[];
      setCart(updatedCart);
      return;
    }

    const updatedCart = cart.map(item => {
      if (item.productId === productId) {
        const newQty = item.quantity + delta;
        if (newQty <= 0) return null;
        if (newQty > product.stock) {
          setFormError(`ບໍ່ສາມາດເພີ່ມໄດ້ເນື່ອງຈາກສິນຄ້າໃນຄັງມີພຽງ ${product.stock} ຊິ້ນ`);
          return item;
        }
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(Boolean) as OrderItem[];

    setCart(updatedCart);
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart(cart.filter(item => item.productId !== productId));
  };

  const subtotalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountVal = typeof discount === 'number' && !isNaN(discount) ? Math.max(0, discount) : 0;
  const totalAmount = Math.max(0, subtotalAmount - discountVal);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    // Validation
    if (!customerName.trim()) return setFormError('ກະລຸນາປ້ອນຊື່ລູກຄ້າ');
    if (!customerPhone.trim()) return setFormError('ກະລຸນາປ້ອນເບີໂທລະສັບ');
    if (!customerAddress.trim()) return setFormError('ກະລຸນາປ້ອນທີ່ຢູ່ຈັດສົ່ງ');
    if (cart.length === 0) return setFormError('ກະລຸນາເພີ່ມສິນຄ້າລົງໃນຕະກ້າຢ່າງໜ້ອຍ 1 ລາຍການ');

    setIsSubmitting(true);
    try {
      if (paymentStatusChoice === 'paid' && !paymentSlip) {
        setIsSubmitting(false);
        return setFormError('ກະລຸນາອັບໂຫຼດ Slip ໃບບິນໂອນເງິນ ເພື່ອຢືນຢັນການຈ່າຍ');
      }

      const creatorName = userProfile?.displayName || userProfile?.email?.split('@')[0] || 'Staff';
      const creatorEmail = userProfile?.email || '';
      const creatorId = userProfile?.uid || '';

      await addOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        items: cart,
        subtotalAmount,
        discount: discountVal,
        totalAmount,
        trackingNumber: trackingNumber.trim(),
        shippingCompany: shippingCompany,
        paymentMethod: paymentStatusChoice === 'cod' ? 'cod' : 'transfer',
        paymentStatus: paymentStatusChoice,
        paymentSlip: paymentStatusChoice === 'paid' ? paymentSlip : '',
        createdByName: creatorName,
        createdByEmail: creatorEmail,
        createdById: creatorId
      } as any, userId);

      setSuccessMessage('ສ້າງອໍເດີໃໝ່ສຳເລັດແລ້ວ!');
      
      // Clear Form
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setTrackingNumber('');
      setPaymentMethod('cod');
      setPaymentSlip('');
      setDiscount('');
      setCart([]);
      
      setTimeout(() => {
        setSuccessMessage(null);
        onNavigate('orders-list'); // Auto navigate to list
      }, 1500);

    } catch (err: any) {
      setFormError(err?.message || 'ເກີດຂໍ້ຜິດພາດໃນການສ້າງອໍເດີ');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 font-sans pb-12">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">ສ້າງອໍເດີໃໝ່</h1>
        <p className="text-sm text-gray-500 mt-1">ບັນທຶກຂໍ້ມູນລູກຄ້າ, ເລືອກສິນຄ້າ ແລະ ລະບຸການຈັດສົ່ງ</p>
      </div>

      {successMessage && (
        <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-r-lg flex items-center shadow-sm animate-fade-in">
          <Check className="w-5 h-5 text-emerald-600 mr-2" />
          <p className="text-sm text-emerald-800 font-medium">{successMessage}</p>
        </div>
      )}

      {formError && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-start text-xs text-red-700">
          <AlertTriangle className="w-4 h-4 mr-1.5 flex-shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-red-600"></div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* LEFT: Customer & Shipping Information */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Smart Autofill Helper Card */}
            <div className="bg-gradient-to-br from-amber-50 to-orange-50/20 p-5 rounded-2xl border border-amber-100 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-amber-900 flex items-center">
                  <Sparkles className="w-4 h-4 mr-1.5 text-amber-500 animate-pulse" /> 
                  ກອກຂໍ້ມູນລູກຄ້າອັດຕະໂນມັດ (Smart Autofill)
                </h2>
                <span className="text-[9px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded-sm uppercase tracking-wide">
                  Helper Tool
                </span>
              </div>
              
              <p className="text-[11px] text-amber-800/80 leading-relaxed">
                ວາງຂໍ້ຄວາມທີ່ຄັດລອກມາຈາກແຊັດ (ຊື່, ເບີໂທ, ທີ່ຢູ່) ເພື່ອໃຫ້ລະບົບວິເຄາະ ແລະ ປ້ອນຂໍ້ມູນໃຫ້ອັດຕະໂນມັດ:
              </p>

              <div className="space-y-2.5">
                <div className="relative">
                  <textarea
                    value={rawPasteText}
                    onChange={(e) => setRawPasteText(e.target.value)}
                    placeholder="ຕົວຢ່າງ: ສົມພອນ ແກ້ວມະນີ 02099881122 ບ້ານໂພນທັນ ໄຊເສດຖາ ວຽງຈັນ"
                    rows={2}
                    className="w-full p-2.5 text-xs border border-amber-200/50 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500 placeholder-amber-900/30 text-amber-950 font-sans leading-relaxed"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-amber-800/70 font-bold">ຂໍ້ມູນຕົວຢ່າງ:</span>
                    {demoPresets.map((preset, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => {
                          setCustomerName(preset.name);
                          setCustomerPhone(preset.phone);
                          setCustomerAddress(preset.address);
                          setSuccessMessage(`ກອກຂໍ້ມູນຕົວຢ່າງຂອງ "${preset.name}" ແລ້ວ!`);
                          setTimeout(() => setSuccessMessage(null), 1500);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-amber-100 border border-amber-200/40 hover:border-amber-300 rounded text-[10px] font-medium text-amber-900 transition-colors cursor-pointer shadow-2xs"
                      >
                        {preset.shortName.split(' ')[0]}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSmartParse(rawPasteText)}
                    className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-center shadow-xs"
                  >
                    <Clipboard className="w-3.5 h-3.5 mr-1" /> ວິເຄາະ ແລະ ປ້ອນຂໍ້ມູນ
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b border-slate-100 pb-3 flex items-center">
                <User className="w-4 h-4 mr-2 text-red-600" /> ຂໍ້ມູນລູກຄ້າ
              </h2>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ຊື່ ແລະ ນາມສະກຸນ <span className="text-red-500 font-bold">*</span></label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                      <User className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="ປ້ອນຊື່ ແລະ ນາມສະກຸນລູກຄ້າ..."
                      className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ເບີໂທລະສັບຕິດຕໍ່ <span className="text-red-500 font-bold">*</span></label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                      <Phone className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="ຕົວຢ່າງ: 020 XXXXXXXX"
                      className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-mono"
                      required
                    />
                  </div>
                  {matchedCustomer && (
                    <div className="mt-1.5 flex items-center justify-between text-[11px] bg-red-50/80 border border-red-100 p-2 rounded-lg animate-fade-in">
                      <span className="text-red-800 font-medium flex items-center">
                        <Sparkles className="w-3.5 h-3.5 mr-1 text-red-500 animate-pulse" />
                        ລູກຄ້າເກົ່າ: <strong className="font-bold ml-1 text-red-950">{matchedCustomer.name}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerName(matchedCustomer.name);
                          setCustomerAddress(matchedCustomer.address);
                          setSuccessMessage(`ຕື່ມຂໍ້ມູນຂອງ "${matchedCustomer.name}" ແລ້ວ!`);
                          setTimeout(() => setSuccessMessage(null), 1500);
                        }}
                        className="text-[10px] bg-red-600 hover:bg-red-700 text-white font-bold px-2 py-1 rounded-md cursor-pointer transition-colors"
                      >
                        ຕື່ມຂໍ້ມູນຄືນໃໝ່
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ທີ່ຢູ່ຈັດສົ່ງໂດຍລະອຽດ <span className="text-red-500 font-bold">*</span></label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-start pl-3 pt-2.5 text-slate-400">
                      <MapPin className="w-4 h-4" />
                    </span>
                    <textarea
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="ບ້ານ, ເມືອງ, ແຂວງ ແລະ ຈຸດອ້າງອີງທີ່ຢູ່..."
                      rows={3}
                      className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                      required
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Shipping selection */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b border-slate-100 pb-3 flex items-center">
                <Truck className="w-4 h-4 mr-2 text-red-600" /> ການຈັດສົ່ງສິນຄ້າ
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ບໍລິສັດຂົນສົ່ງ <span className="text-red-500 font-bold">*</span></label>
                  <select
                    value={shippingCompany}
                    onChange={(e) => setShippingCompany(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                  >
                    <option value="Anousith Express">Anousith Express (ອານຸສິດ)</option>
                    <option value="HAL Express">HAL Express (ຮຸ່ງອາລຸນ)</option>
                    <option value="Mixay Express">Mixay Express (ມີໄຊ)</option>
                    <option value="J&T Express">J&T Express (ເຈແອນທີ)</option>
                    <option value="Unitel Express">Unitel Express (ຢູນິເທວ)</option>
                    <option value="Other">ອື່ນໆ</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Tracking (ຖ້າມີ)</label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="ຕົວຢ່າງ: ANS9988112"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Payment Section */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b border-slate-100 pb-3 flex items-center">
                <CreditCard className="w-4 h-4 mr-2 text-red-600" /> ສະຖານະການຈ່າຍເງິນ <span className="text-red-500 font-bold ml-1">*</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* COD Option */}
                <button
                  type="button"
                  onClick={() => {
                    setPaymentStatusChoice('cod');
                    setPaymentMethod('cod');
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-between cursor-pointer ${
                    paymentStatusChoice === 'cod'
                      ? 'border-red-600 bg-red-50/10 ring-2 ring-red-500/5'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">ເກັບເງິນປາຍທາງ COD</span>
                    <input
                      type="radio"
                      checked={paymentStatusChoice === 'cod'}
                      onChange={() => {
                        setPaymentStatusChoice('cod');
                        setPaymentMethod('cod');
                      }}
                      className="accent-red-600 w-4 h-4"
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-2 leading-normal">
                    ຊຳລະເງິນສົດກັບພະນັກງານຂົນສົ່ງ
                  </span>
                </button>

                {/* Bank Transfer Paid Option */}
                <button
                  type="button"
                  onClick={() => {
                    setPaymentStatusChoice('paid');
                    setPaymentMethod('transfer');
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-between cursor-pointer ${
                    paymentStatusChoice === 'paid'
                      ? 'border-red-600 bg-red-50/10 ring-2 ring-red-500/5'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-700">💸 ຈ່າຍແລ້ວ (ໂອນເງິນ)</span>
                    <input
                      type="radio"
                      checked={paymentStatusChoice === 'paid'}
                      onChange={() => {
                        setPaymentStatusChoice('paid');
                        setPaymentMethod('transfer');
                      }}
                      className="accent-red-600 w-4 h-4"
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-2 leading-normal">
                    ໂອນເງິນແລ້ວ (ແນບ Slip)
                  </span>
                </button>

                {/* Unpaid Option */}
                <button
                  type="button"
                  onClick={() => {
                    setPaymentStatusChoice('unpaid');
                    setPaymentMethod('transfer');
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-between cursor-pointer ${
                    paymentStatusChoice === 'unpaid'
                      ? 'border-red-600 bg-red-50/10 ring-2 ring-red-500/5'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-700">⏳ ຄ້າງຈ່າຍ (ຊຳລະນຳຫຼັງ)</span>
                    <input
                      type="radio"
                      checked={paymentStatusChoice === 'unpaid'}
                      onChange={() => {
                        setPaymentStatusChoice('unpaid');
                        setPaymentMethod('transfer');
                      }}
                      className="accent-red-600 w-4 h-4"
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-2 leading-normal">
                    ລໍຖ້າລູກຄ້າໂອນເງິນ
                  </span>
                </button>
              </div>

              {/* Payment Slip Upload (conditional on bank transfer paid) */}
              {paymentStatusChoice === 'paid' && (
                <div className="space-y-3 pt-2 animate-fade-in">
                  <label className="block text-xs font-semibold text-gray-700">ແນບຮູບພາບ Slip ໂອນເງິນ <span className="text-red-500 font-bold">*</span></label>
                  
                  {!paymentSlip ? (
                    <div className="border-2 border-dashed border-slate-300 hover:border-red-500 rounded-xl p-6 transition-colors flex flex-col items-center justify-center space-y-2 bg-slate-50/50 cursor-pointer relative">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      <ImageIcon className="w-8 h-8 text-slate-400" />
                      <span className="text-xs font-semibold text-slate-700">ຄລິກເພື່ອອັບໂຫຼດ ຫຼື ລາກຮູບມາໃສ່</span>
                      <span className="text-[10px] text-slate-400 font-sans">ຮອງຮັບໄຟລ໌ຮູບພາບ (ຈຳກັດບໍ່ເກີນ 2MB)</span>
                    </div>
                  ) : (
                    <div className="relative border border-slate-200 rounded-xl p-3 bg-slate-50 flex items-center space-x-4">
                      <div className="w-16 h-20 bg-white border border-slate-200 rounded-md overflow-hidden flex-shrink-0 flex items-center justify-center">
                        <img src={paymentSlip} alt="Payment slip" className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-slate-800 truncate">ໃບບິນໂອນເງິນ (Slip)</div>
                        <div className="text-[10px] text-emerald-600 font-semibold mt-0.5 flex items-center">
                          <Check className="w-3 h-3 mr-1" /> ໂຫຼດຮູບພາບສຳເລັດແລ້ວ
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPaymentSlip('')}
                        className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-full transition-colors cursor-pointer"
                        title="ລົບຮູບພາບ"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Cart & Products Selection */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-gray-900 flex items-center">
                  <ShoppingCart className="w-4 h-4 mr-2 text-red-600" /> ເລືອກສິນຄ້າລົງຕະກ້າ
                </h2>
              </div>

              {/* Mode Switcher Tabs */}
              <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setProductAddMode('stock')}
                  className={`flex-1 py-2 px-2.5 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                    productAddMode === 'stock'
                      ? 'bg-white text-slate-900 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <ShoppingCart className="w-3.5 h-3.5 mr-1.5 text-red-600" />
                  ເລືອກຈາກຄັງສິນຄ້າ
                </button>
                <button
                  type="button"
                  onClick={() => setProductAddMode('custom')}
                  className={`flex-1 py-2 px-2.5 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                    productAddMode === 'custom'
                      ? 'bg-white text-slate-900 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <PackagePlus className="w-3.5 h-3.5 mr-1.5 text-amber-600" />
                  ເພີ່ມສິນຄ້າກຳນົດເອງ
                </button>
              </div>

              {/* Mode 1: Select from existing stock */}
              {productAddMode === 'stock' && (
                <>
                  {/* Quick Barcode Scanner Box */}
                  <div className="bg-slate-900 text-white p-3.5 rounded-xl space-y-2 border border-slate-800 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-red-400 flex items-center space-x-1.5">
                        <Barcode className="w-4 h-4" />
                        <span>ສະແກນ Barcode ເພີ່ມລົງຕະກ້າອັດຕະໂນມັດ</span>
                      </span>
                      <span className="text-[10px] text-slate-400">
                        (ກ້ອງ/Handheld)
                      </span>
                    </div>

                    <div className="flex gap-1.5">
                      <div className="relative flex-grow">
                        <input
                          type="text"
                          value={quickBarcode}
                          onChange={(e) => setQuickBarcode(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleBarcodeScanAdd(quickBarcode);
                            }
                          }}
                          placeholder="ສະແກນ ຫຼື ປ້ອນລະຫັດ Barcode..."
                          className="w-full pl-3 pr-8 py-2 text-xs bg-slate-800 text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 font-mono placeholder:text-slate-500"
                        />
                        {quickBarcode && (
                          <button
                            type="button"
                            onClick={() => setQuickBarcode('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleBarcodeScanAdd(quickBarcode)}
                        className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex-shrink-0 flex items-center space-x-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>ເພີ່ມ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsScannerOpen(true)}
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-red-400 hover:text-red-300 border border-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer flex-shrink-0 flex items-center space-x-1"
                        title="ເປີດກ້ອງສະແກນບາໂຄດ"
                      >
                        <Camera className="w-4 h-4" />
                        <span className="hidden sm:inline">ກ້ອງສະແກນ</span>
                      </button>
                    </div>
                  </div>

                  {products.length === 0 ? (
                    <div className="text-center py-4 text-xs text-slate-400">
                      ບໍ່ມີສິນຄ້າພ້ອມຂາຍໃນຄັງ. ສາມາດເລືອກ "ເພີ່ມສິນຄ້າກຳນົດເອງ" ດ້ານເທິງໄດ້.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">ເລືອກສິນຄ້າ</label>
                        <select
                          value={selectedProductId}
                          onChange={(e) => setSelectedProductId(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                        >
                          {products.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.category ? `[${p.category}] ` : ''}{p.name} {p.barcode ? `(Barcode: ${p.barcode})` : `(${p.sku})`} - {formatPrice(p.price)} (ສະຕັອກ: {p.stock})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex gap-2">
                        <div className="w-1/3">
                          <label className="block text-xs font-semibold text-gray-700 mb-1">ຈຳນວນ</label>
                          <input
                            type="number"
                            min="1"
                            value={selectedQuantity}
                            onChange={(e) => setSelectedQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-mono"
                          />
                        </div>
                        <div className="w-2/3 flex items-end">
                          <button
                            type="button"
                            onClick={handleAddToCart}
                            className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center"
                          >
                            <Plus className="w-4 h-4 mr-1" /> ເພີ່ມລົງຕະກ້າ
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Mode 2: Create Custom Product on the fly */}
              {productAddMode === 'custom' && (
                <div className="space-y-3 bg-amber-50/60 p-3.5 rounded-xl border border-amber-200/70">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 flex items-center">
                      <Tag className="w-3.5 h-3.5 mr-1 text-amber-600" /> ກຳນົດຊື່ສິນຄ້າ, ລາຄາ ແລະ ຈຳນວນເອງ
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                      ຊື່ສິນຄ້າ / ລາຍການ <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="ຕົວຢ່າງ: ເສື້ອຢືດ Custom ພິເສດ"
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                        ລາຄາ (ກີບ) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={customPrice}
                        onChange={(e) => setCustomPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                        placeholder="0"
                        className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                        ຈຳນວນ <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={customQuantity}
                        onChange={(e) => setCustomQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 pt-1">
                    <input
                      type="checkbox"
                      id="saveToStock"
                      checked={saveToCatalog}
                      onChange={(e) => setSaveToCatalog(e.target.checked)}
                      className="accent-amber-600 rounded text-amber-600 focus:ring-amber-500 w-3.5 h-3.5 cursor-pointer"
                    />
                    <label htmlFor="saveToStock" className="text-[11px] text-slate-700 cursor-pointer select-none">
                      ບັນທຶກສິນຄ້ານີ້ເຂົ້າຄັງສິນຄ້າ (Catalog) ພ້ອມ
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddCustomProduct}
                    className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center shadow-xs"
                  >
                    <Plus className="w-4 h-4 mr-1" /> ເພີ່ມສິນຄ້າກຳນົດເອງລົງຕະກ້າ
                  </button>
                </div>
              )}

              {/* Cart List */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-800">ລາຍການໃນຕະກ້າ ({cart.length})</h3>
                  {cart.length > 0 && (
                    <span className="text-[10px] text-slate-400">ຄລິກ ✏️ ເພື່ອປັບລາຄາຂາຍ</span>
                  )}
                </div>

                {cart.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400">
                    ຍັງບໍ່ມີສິນຄ້າໃນຕະກ້າ
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {cart.map((item) => {
                      const isEditing = editingPriceId === item.productId;
                      return (
                        <div key={item.productId} className="p-2.5 bg-slate-50 rounded-lg border border-slate-100 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-1.5 min-w-0 flex-1 pr-2">
                              <p className="text-xs font-semibold text-gray-900 truncate">{item.productName}</p>
                              {item.isCustom && (
                                <span className="text-[9px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.2 rounded shrink-0">
                                  ກຳນົດເອງ
                                </span>
                              )}
                            </div>

                            <div className="flex items-center space-x-1.5 shrink-0">
                              <div className="flex items-center border border-slate-200 rounded-md bg-white">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateQuantity(item.productId, -1)}
                                  className="p-1 hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="px-2 text-xs font-mono font-bold text-slate-800">{item.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateQuantity(item.productId, 1)}
                                  className="p-1 hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveFromCart(item.productId)}
                                className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                title="ລົບອອກຈາກຕະກ້າ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Price row with edit button */}
                          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/50">
                            <span className="text-slate-500">ລາຄາຂາຍ:</span>
                            {isEditing ? (
                              <div className="flex items-center space-x-1">
                                <input
                                  type="number"
                                  value={editingPriceVal}
                                  onChange={(e) => setEditingPriceVal(e.target.value)}
                                  className="w-24 px-1.5 py-0.5 text-xs border border-red-400 rounded focus:outline-none font-mono text-right bg-white"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSavePrice(item.productId)}
                                  className="px-2 py-0.5 bg-red-600 text-white rounded text-[10px] font-bold cursor-pointer hover:bg-red-700"
                                >
                                  ບັນທຶກ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPriceId(null)}
                                  className="px-1.5 py-0.5 bg-slate-200 text-slate-700 rounded text-[10px] cursor-pointer hover:bg-slate-300"
                                >
                                  X
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center space-x-1">
                                <span className="text-red-600 font-bold font-mono">{formatPrice(item.price)}</span>
                                <button
                                  type="button"
                                  onClick={() => handleStartEditPrice(item)}
                                  className="p-0.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                                  title="ປັບລາຄາຂາຍ"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Pricing breakdown */}
              <div className="border-t border-slate-100 pt-4 space-y-2 text-xs">
                <div className="flex justify-between items-center text-slate-500">
                  <span>ຄ່າສິນຄ້າລວມ</span>
                  <span className="font-semibold text-slate-800">{formatPrice(subtotalAmount)}</span>
                </div>

                {/* Discount Input Row */}
                <div className="flex justify-between items-center text-slate-700 bg-red-50/60 p-2.5 rounded-xl border border-red-100/80 shadow-2xs">
                  <span className="font-bold text-red-700 flex items-center">
                    <Tag className="w-3.5 h-3.5 mr-1.5 text-red-600" />
                    ສ່ວນຫຼຸດ (Discount)
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={discount}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0);
                        setDiscount(val);
                      }}
                      placeholder="0"
                      className="w-28 px-2.5 py-1 text-xs border border-red-300 rounded-lg bg-white text-right font-mono focus:outline-none focus:ring-2 focus:ring-red-500/30 font-bold text-red-600 shadow-2xs"
                    />
                    <span className="text-xs text-red-700 font-bold">ກີບ</span>
                  </div>
                </div>

                <div className="flex justify-between text-slate-500">
                  <span>ຄ່າຈັດສົ່ງ (ເກັບປາຍທາງ/ຕາມຈິງ)</span>
                  <span className="font-medium text-emerald-600">ອີງຕາມຂົນສົ່ງ</span>
                </div>

                <div className="flex justify-between text-sm font-bold text-gray-900 border-t border-slate-100 pt-2.5">
                  <span>ຍອດລວມທັງໝົດ</span>
                  <div className="text-right">
                    <span className="text-red-600 text-base">{formatPrice(totalAmount)}</span>
                    {discountVal > 0 && (
                      <p className="text-[10px] text-emerald-600 font-semibold">(ປະຢັດໄປ {formatPrice(discountVal)})</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Submit Order Button */}
              <button
                type="submit"
                disabled={cart.length === 0 || isSubmitting}
                className={`w-full py-3 px-4 rounded-xl text-xs font-bold text-white transition-all flex items-center justify-center cursor-pointer shadow-md ${
                  cart.length === 0 || isSubmitting 
                    ? 'bg-slate-300 cursor-not-allowed opacity-60' 
                    : 'bg-red-600 hover:bg-red-700 shadow-red-200'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    ກຳລັງສ້າງອໍເດີ...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 mr-1.5" /> ຢືນຢັນການສ້າງອໍເດີ
                  </>
                )}
              </button>
            </div>
          </div>

        </form>
      )}

      {/* Barcode Camera Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={(scannedCode) => {
          handleBarcodeScanAdd(scannedCode);
          setIsScannerOpen(false);
        }}
      />
    </div>
  );
}
