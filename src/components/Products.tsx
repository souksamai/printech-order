import React, { useState, useEffect } from 'react';
import { Product } from '../types';
import { getProducts, addProduct, updateProduct, deleteProduct } from '../firebase';
import { 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  X, 
  Tag, 
  Package, 
  Check, 
  AlertTriangle, 
  Sparkles, 
  Camera, 
  Barcode, 
  TrendingUp, 
  Coins, 
  FolderTree, 
  Layers,
  BarChart3,
  FileSpreadsheet,
  Download
} from 'lucide-react';
import BarcodeScannerModal from './BarcodeScannerModal';

interface ProductsProps {
  userId: string;
}

const PRESET_CATEGORIES = [
  'ເສື້ອຜ້າ/ເຄື່ອງນຸ່ງ',
  'ເກີບ/ໝວກ/ແຟຊັ່ນ',
  'ອາຫານ/ເຄື່ອງດື່ມ',
  'ເຄື່ອງສຳອາງ/ຄວາມງາມ',
  'ເຄື່ອງໃຊ້ໄຟຟ້າ/ໄອທີ',
  'ເຄື່ອງໃຊ້ທົ່ວໄປ'
];

export default function Products({ userId }: ProductsProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  
  // Selection & Bulk Actions
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isBulkDeleteConfirmOpen, setIsBulkDeleteConfirmOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Barcode Scanner Modal states
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isSearchScannerOpen, setIsSearchScannerOpen] = useState(false);

  // Modal & Form States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    category: 'ເສື້ອຜ້າ/ເຄື່ອງນຸ່ງ',
    costPrice: '',
    price: '',
    barcode: '',
    sku: '',
    stock: '',
    description: ''
  });
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadProducts();
  }, [userId]);

  async function loadProducts() {
    setLoading(true);
    try {
      const data = await getProducts(userId);
      setProducts(data);
    } catch (e) {
      console.error("Error loading products", e);
    } finally {
      setLoading(false);
    }
  }

  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setFormData({
      name: '',
      category: 'ເສື້ອຜ້າ/ເຄື່ອງນຸ່ງ',
      costPrice: '',
      price: '',
      barcode: '',
      sku: '',
      stock: '',
      description: ''
    });
    setIsCustomCategory(false);
    setCustomCategoryInput('');
    setFormError(null);
    setIsSubmitting(false);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (product: Product) => {
    setEditingProduct(product);
    const hasPresetCategory = PRESET_CATEGORIES.includes(product.category || '');
    setFormData({
      name: product.name,
      category: hasPresetCategory ? (product.category || 'ເສື້ອຜ້າ/ເຄື່ອງນຸ່ງ') : 'custom',
      costPrice: product.costPrice !== undefined ? product.costPrice.toString() : '',
      price: product.price.toString(),
      barcode: product.barcode || '',
      sku: product.sku,
      stock: product.stock.toString(),
      description: product.description || ''
    });
    if (!hasPresetCategory && product.category) {
      setIsCustomCategory(true);
      setCustomCategoryInput(product.category);
    } else {
      setIsCustomCategory(false);
      setCustomCategoryInput('');
    }
    setFormError(null);
    setIsSubmitting(false);
    setIsModalOpen(true);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'category') {
      if (value === 'custom') {
        setIsCustomCategory(true);
        setFormData(prev => ({ ...prev, category: 'custom' }));
      } else {
        setIsCustomCategory(false);
        setFormData(prev => ({ ...prev, category: value }));
      }
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const generateAutoSKU = () => {
    let prefix = 'PRD';
    if (formData.name.trim()) {
      const uppercaseOnly = formData.name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (uppercaseOnly.length >= 3) {
        prefix = uppercaseOnly.substring(0, 4);
      } else {
        const cleanName = formData.name.trim()
          .replace(/[^a-zA-Z0-9\s]/g, '')
          .split(/\s+/)
          .map(word => word[0])
          .join('')
          .toUpperCase();
        if (cleanName && cleanName.length >= 2) {
          prefix = cleanName.substring(0, 4);
        } else {
          prefix = 'PRD';
        }
      }
    }
    
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    const newSku = `${prefix}-${suffix}`;
    setFormData(prev => ({ ...prev, sku: newSku }));
  };

  const generateAutoBarcode = () => {
    // Generate a 13-digit Lao/General barcode starting with 885
    const randomDigits = Math.floor(100000000 + Math.random() * 900000000).toString();
    const newBarcode = `885${randomDigits}`;
    setFormData(prev => ({ ...prev, barcode: newBarcode }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    // Form Validation
    if (!formData.name.trim()) return setFormError('ກະລຸນາປ້ອນຊື່ສິນຄ້າ');
    if (!formData.sku.trim()) return setFormError('ກະລຸນາປ້ອນລະຫັດສິນຄ້າ (SKU)');
    if (!formData.price || parseFloat(formData.price) <= 0) return setFormError('ລາຄາສິນຄ້າຕ້ອງຫຼາຍກວ່າ 0');
    if (!formData.stock || parseInt(formData.stock) < 0) return setFormError('ຈຳນວນສິນຄ້າໃນສະຕັອກຕ້ອງບໍ່ຫຼຸດ 0');

    const finalCategory = isCustomCategory ? customCategoryInput.trim() || 'ສິນຄ້າທົ່ວໄປ' : formData.category;

    setIsSubmitting(true);
    try {
      const priceNum = parseFloat(formData.price);
      const costPriceNum = formData.costPrice ? parseFloat(formData.costPrice) : 0;
      const stockNum = parseInt(formData.stock);

      if (editingProduct) {
        // Edit flow
        await updateProduct(editingProduct.id, {
          name: formData.name.trim(),
          sku: formData.sku.trim().toUpperCase(),
          price: priceNum,
          costPrice: costPriceNum,
          category: finalCategory,
          barcode: formData.barcode.trim(),
          stock: stockNum,
          description: formData.description.trim()
        });
        showSuccess('ອັບເດດຂໍ້ມູນສິນຄ້າສຳເລັດແລ້ວ!');
      } else {
        // Add flow
        // Check if SKU already exists
        const skuExists = products.some(p => p.sku.toUpperCase() === formData.sku.trim().toUpperCase());
        if (skuExists) {
          setIsSubmitting(false);
          return setFormError('ລະຫັດສິນຄ້າ (SKU) ນີ້ມີຢູ່ໃນລະບົບແລ້ວ');
        }

        await addProduct({
          name: formData.name.trim(),
          sku: formData.sku.trim().toUpperCase(),
          price: priceNum,
          costPrice: costPriceNum,
          category: finalCategory,
          barcode: formData.barcode.trim(),
          stock: stockNum,
          description: formData.description.trim()
        }, userId);
        showSuccess('ເພີ່ມສິນຄ້າໃໝ່ສຳເລັດແລ້ວ!');
      }

      setIsModalOpen(false);
      loadProducts();
    } catch (err: any) {
      setFormError(err?.message || 'ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກຂໍ້ມູນ');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteProduct(id);
      setSelectedProductIds(prev => prev.filter(pId => pId !== id));
      setIsDeleteConfirmOpen(null);
      showSuccess('ລົບສິນຄ້າອອກຈາກລະບົບແລ້ວ!');
      loadProducts();
    } catch (err) {
      console.error(err);
    }
  };

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('lo-LA', { style: 'currency', currency: 'LAK', maximumFractionDigits: 0 }).format(price);
  };

  // Get unique categories list for filtering
  const allCategories = Array.from(new Set([
    ...PRESET_CATEGORIES,
    ...products.map(p => p.category).filter(Boolean) as string[]
  ]));

  const filteredProducts = products.filter(p => {
    const matchesSearch = 
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.barcode && p.barcode.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = selectedCategoryFilter === 'all' || p.category === selectedCategoryFilter;

    return matchesSearch && matchesCategory;
  });

  // Selection Logic
  const isAllFilteredSelected = filteredProducts.length > 0 && filteredProducts.every(p => selectedProductIds.includes(p.id));

  const handleSelectAll = () => {
    if (isAllFilteredSelected) {
      const filteredIdsSet = new Set(filteredProducts.map(p => p.id));
      setSelectedProductIds(prev => prev.filter(id => !filteredIdsSet.has(id)));
    } else {
      const newSelected = new Set([...selectedProductIds, ...filteredProducts.map(p => p.id)]);
      setSelectedProductIds(Array.from(newSelected));
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedProductIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Bulk Delete Handler
  const handleBulkDelete = async () => {
    if (selectedProductIds.length === 0 || isBulkDeleting) return;
    setIsBulkDeleting(true);
    try {
      await Promise.all(selectedProductIds.map(id => deleteProduct(id)));
      const count = selectedProductIds.length;
      setSelectedProductIds([]);
      setIsBulkDeleteConfirmOpen(false);
      showSuccess(`ລົບສິນຄ້າ ${count} ລາຍການອອກຈາກລະບົບແລ້ວ!`);
      loadProducts();
    } catch (err) {
      console.error("Bulk delete error:", err);
      setFormError("ເກີດຂໍ້ຜິດພາດໃນການລົບສິນຄ້າ");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // CSV Export Handler
  const handleExportCSV = () => {
    // Export selected products if any selected, otherwise export filtered products
    const itemsToExport = selectedProductIds.length > 0
      ? products.filter(p => selectedProductIds.includes(p.id))
      : filteredProducts;

    if (itemsToExport.length === 0) {
      setFormError('ບໍ່ມີຂໍ້ມູນສິນຄ້າທີ່ຈະດາວໂຫຼດ');
      return;
    }

    const headers = [
      'SKU (ລະຫັດສິນຄ້າ)',
      'Barcode (ບາໂຄດ)',
      'Product Name (ຊື່ສິນຄ້າ)',
      'Category (ປະເພດສິນຄ້າ)',
      'Cost Price (ຕົ້ນທຶນ)',
      'Selling Price (ລາຄາຂາຍ)',
      'Expected Profit (ກຳໄລ/ຊິ້ນ)',
      'Stock (ຈຳນວນສະຕັອກ)',
      'Description (ລາຍລະອຽດ)'
    ];

    const rows = itemsToExport.map(p => {
      const cost = p.costPrice || 0;
      const profit = p.price - cost;
      const name = `"${(p.name || '').replace(/"/g, '""')}"`;
      const category = `"${(p.category || 'ສິນຄ້າທົ່ວໄປ').replace(/"/g, '""')}"`;
      const desc = `"${(p.description || '').replace(/"/g, '""')}"`;
      const sku = `"${(p.sku || '').replace(/"/g, '""')}"`;
      const barcode = `"${(p.barcode || '').replace(/"/g, '""')}"`;

      return [
        sku,
        barcode,
        name,
        category,
        cost,
        p.price,
        profit,
        p.stock,
        desc
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const todayStr = new Date().toISOString().split('T')[0];
    link.href = url;
    link.download = `products_${todayStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showSuccess(`ດາວໂຫຼດ CSV ສຳເລັດແລ້ວ! (${itemsToExport.length} ລາຍການ)`);
  };

  // Calculate Summary Metrics
  const totalProducts = products.length;
  const totalStockItems = products.reduce((sum, p) => sum + p.stock, 0);
  const totalSellingValue = products.reduce((sum, p) => sum + (p.price * p.stock), 0);
  const totalCostValue = products.reduce((sum, p) => sum + ((p.costPrice || 0) * p.stock), 0);
  const totalExpectedProfit = totalSellingValue - totalCostValue;

  // Real-time calculation for Form
  const formSellingPrice = parseFloat(formData.price) || 0;
  const formCostPrice = parseFloat(formData.costPrice) || 0;
  const formUnitProfit = formSellingPrice - formCostPrice;
  const formProfitMargin = formSellingPrice > 0 ? ((formUnitProfit / formSellingPrice) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-6 font-sans">
      {/* Header and Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">ສ້າງ ແລະ ຈັດການລາຍການສິນຄ້າ</h1>
          <p className="text-sm text-gray-500 mt-1">ເພີ່ມປະເພດ, ລາຄາຕົ້ນທຶນ (ກຳໄລ), ລະຫັດບາໂຄດ ແລະ ຕິດຕາມສະຕັອກ</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {/* Download CSV Button */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 font-semibold rounded-xl text-xs sm:text-sm flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
            title="ດາວໂຫຼດລາຍການສິນຄ້າເປັນໄຟລ໌ CSV/Excel"
          >
            <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-600" />
            <span>ດາວໂຫຼດເປັນ .CSV</span>
            {selectedProductIds.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.2 bg-emerald-200 text-emerald-900 rounded-full text-[10px] font-bold">
                {selectedProductIds.length}
              </span>
            )}
          </button>

          {/* Delete Selected Items Button */}
          {selectedProductIds.length > 0 && (
            <button
              type="button"
              onClick={() => setIsBulkDeleteConfirmOpen(true)}
              className="px-3.5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-xs sm:text-sm flex items-center justify-center transition-colors shadow-sm cursor-pointer animate-fade-in"
            >
              <Trash2 className="w-4 h-4 mr-1.5" />
              <span>ລົບລາຍການທີ່ເລືອກ ({selectedProductIds.length})</span>
            </button>
          )}

          {/* Add New Product Button */}
          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2.5 bg-red-600 text-white font-medium rounded-xl text-xs sm:text-sm flex items-center justify-center hover:bg-red-700 transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4 mr-1.5" /> ເພີ່ມສິນຄ້າໃໝ່
          </button>
        </div>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total Products */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-sm transition-all">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] sm:text-xs font-bold text-slate-500 truncate">ສິນຄ້າທັງໝົດ</span>
            <div className="p-2 bg-red-50 text-red-600 rounded-xl shrink-0">
              <Package className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="text-base sm:text-lg lg:text-xl font-black text-slate-900 truncate tracking-tight">
              {totalProducts} <span className="text-xs sm:text-sm font-bold text-slate-500">ລາຍການ</span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">ລວມ {totalStockItems.toLocaleString()} ຊິ້ນໃນຄັງ</p>
          </div>
        </div>

        {/* Card 2: Total Retail Value */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-sm transition-all">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] sm:text-xs font-bold text-slate-500 truncate">ມູນຄ່າຂາຍລວມ</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl shrink-0">
              <Coins className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="text-sm sm:text-base lg:text-lg font-black text-blue-700 truncate tracking-tight" title={formatPrice(totalSellingValue)}>
              {formatPrice(totalSellingValue)}
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">ຄິດຈາກລາຄາຂາຍ</p>
          </div>
        </div>

        {/* Card 3: Total Cost Value */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-sm transition-all">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] sm:text-xs font-bold text-slate-500 truncate">ມູນຄ່າຕົ້ນທຶນລວມ</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl shrink-0">
              <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="text-sm sm:text-base lg:text-lg font-black text-amber-700 truncate tracking-tight" title={formatPrice(totalCostValue)}>
              {formatPrice(totalCostValue)}
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">ຄິດຈາກລາຄາຕົ້ນທຶນ</p>
          </div>
        </div>

        {/* Card 4: Estimated Profit */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-sm transition-all">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] sm:text-xs font-bold text-slate-500 truncate">ກຳໄລຄາດຄະເນລວມ</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl shrink-0">
              <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="text-sm sm:text-base lg:text-lg font-black text-emerald-600 truncate tracking-tight" title={`+${formatPrice(totalExpectedProfit)}`}>
              +{formatPrice(totalExpectedProfit)}
            </div>
            <p className="text-[10px] sm:text-[11px] text-emerald-600/80 font-medium truncate">ຖ້າຂາຍໝົດສະຕັອກ</p>
          </div>
        </div>
      </div>

      {/* Success Notification */}
      {successMessage && (
        <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-r-lg flex items-center justify-between shadow-sm animate-fade-in">
          <div className="flex items-center">
            <Check className="w-5 h-5 text-emerald-600 mr-2" />
            <p className="text-sm text-emerald-800 font-medium">{successMessage}</p>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col md:flex-row items-center gap-3">
        {/* Search input */}
        <div className="relative flex-grow w-full">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            placeholder="ຄົ້ນຫາສິນຄ້າ ດ້ວຍຊື່, SKU, Barcode ຫຼື ປະເພດສິນຄ້າ..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-10 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Camera Barcode Quick Search */}
        <button
          type="button"
          onClick={() => setIsSearchScannerOpen(true)}
          className="w-full md:w-auto px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center space-x-1.5 flex-shrink-0"
          title="ສະແກນບາໂຄດເພື່ອຄົ້ນຫາສິນຄ້າ"
        >
          <Camera className="w-4 h-4 text-red-400" />
          <span>ສະແກນ Barcode</span>
        </button>

        {/* Category Filter Dropdown */}
        <div className="w-full md:w-56 flex-shrink-0">
          <select
            value={selectedCategoryFilter}
            onChange={(e) => setSelectedCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-slate-50/50"
          >
            <option value="all">📁 ປະເພດສິນຄ້າທັງໝົດ ({products.length})</option>
            {allCategories.map((cat, idx) => {
              const count = products.filter(p => p.category === cat).length;
              return (
                <option key={idx} value={cat}>
                  🏷️ {cat} ({count})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Selection Info Bar */}
      {selectedProductIds.length > 0 && (
        <div className="bg-red-50 border border-red-200 p-3 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs animate-fade-in shadow-2xs">
          <div className="flex items-center space-x-2 text-red-900 font-medium">
            <Check className="w-4 h-4 text-red-600 bg-white rounded-full p-0.5 border border-red-300" />
            <span>ເລືອກແລ້ວ <strong className="text-red-700 font-bold">{selectedProductIds.length}</strong> ລາຍການ</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleExportCSV}
              className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-lg font-semibold flex items-center space-x-1 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>ດາວໂຫຼດ .CSV ທີ່ເລືອກ ({selectedProductIds.length})</span>
            </button>
            <button
              onClick={() => setIsBulkDeleteConfirmOpen(true)}
              className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold flex items-center space-x-1 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>ລົບ {selectedProductIds.length} ລາຍການ</span>
            </button>
            <button
              onClick={() => setSelectedProductIds([])}
              className="px-2 py-1 text-slate-500 hover:text-slate-800 font-medium underline cursor-pointer"
            >
              ຍົກເລີກການເລືອກ
            </button>
          </div>
        </div>
      )}

      {/* Product List Table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-red-600"></div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="mx-auto w-12 h-12 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-3">
              <Package className="w-6 h-6" />
            </div>
            <p className="text-slate-500 font-medium">ບໍ່ພົບລາຍການສິນຄ້າ</p>
            <p className="text-slate-400 text-xs mt-1">ລອງປ່ຽນຄຳຄົ້ນຫາ, ປ່ຽນປະເພດສິນຄ້າ ຫຼື ເພີ່ມສິນຄ້າໃໝ່ເຂົ້າລະບົບ</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <th className="px-4 py-3.5 text-center w-10">
                    <input
                      type="checkbox"
                      checked={isAllFilteredSelected}
                      onChange={handleSelectAll}
                      className="w-4 h-4 text-red-600 rounded border-slate-300 focus:ring-red-500 cursor-pointer"
                      title="ເລືອກທັງໝົດ / ຍົກເລີກທັງໝົດ"
                    />
                  </th>
                  <th className="px-5 py-3.5 text-left">ລະຫັດ SKU / Barcode</th>
                  <th className="px-5 py-3.5 text-left">ຊື່ & ປະເພດສິນຄ້າ</th>
                  <th className="px-5 py-3.5 text-left">ລາຄາຂາຍ / ຕົ້ນທຶນ</th>
                  <th className="px-5 py-3.5 text-left">ກຳໄລ / ຊິ້ນ</th>
                  <th className="px-5 py-3.5 text-left">ສະຕັອກ</th>
                  <th className="px-5 py-3.5 text-right">ຈັດການ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 bg-white">
                {filteredProducts.map((product) => {
                  const cost = product.costPrice || 0;
                  const profit = product.price - cost;
                  const marginPct = product.price > 0 ? ((profit / product.price) * 100).toFixed(0) : '0';
                  const isSelected = selectedProductIds.includes(product.id);

                  return (
                    <tr key={product.id} className={`${isSelected ? 'bg-red-50/40' : 'hover:bg-slate-50/80'} transition-colors`}>
                      <td className="px-4 py-4 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(product.id)}
                          className="w-4 h-4 text-red-600 rounded border-slate-300 focus:ring-red-500 cursor-pointer"
                        />
                      </td>
                      <td className="px-5 py-4">
                        <div className="space-y-1">
                          <div className="text-xs font-mono font-bold text-gray-900">
                            <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {product.sku}
                            </span>
                          </div>
                          {product.barcode ? (
                            <div className="text-[10px] font-mono text-slate-500 flex items-center space-x-1">
                              <Barcode className="w-3 h-3 text-slate-400" />
                              <span>{product.barcode}</span>
                            </div>
                          ) : (
                            <div className="text-[10px] text-slate-300 italic">ບໍ່ມີບາໂຄດ</div>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-gray-900">{product.name}</div>
                          <span className="inline-block px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-medium rounded-full border border-slate-200">
                            🏷️ {product.category || 'ສິນຄ້າທົ່ວໄປ'}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-red-600">
                            {formatPrice(product.price)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            ທຶນ: {cost > 0 ? formatPrice(cost) : '-'}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        {cost > 0 ? (
                          <div className="space-y-0.5">
                            <div className={`text-xs font-bold ${profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                              {profit >= 0 ? '+' : ''}{formatPrice(profit)}
                            </div>
                            <div className="text-[10px] text-slate-400 font-medium">
                              ກຳໄລ {marginPct}%
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">ບໍ່ໄດ້ລະບົບຕົ້ນທຶນ</span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                          product.stock === 0 ? 'bg-red-50 text-red-700' :
                          product.stock <= 5 ? 'bg-amber-50 text-amber-700' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {product.stock} ຊິ້ນ
                          {product.stock === 0 && ' (ໝົດ)'}
                          {product.stock > 0 && product.stock <= 5 && ' (ໃກ້ໝົດ)'}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right space-x-1">
                        <button
                          onClick={() => handleOpenEditModal(product)}
                          className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-red-600 rounded-lg transition-colors cursor-pointer inline-flex"
                          title="ແກ້ໄຂ"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setIsDeleteConfirmOpen(product.id)}
                          className="p-1.5 hover:bg-red-50 text-slate-500 hover:text-red-600 rounded-lg transition-colors cursor-pointer inline-flex"
                          title="ລົບ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 animate-zoom-in max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between flex-shrink-0">
              <div className="flex items-center space-x-2">
                <Package className="w-5 h-5 text-red-400" />
                <h2 className="text-md font-bold">
                  {editingProduct ? 'ແກ້ໄຂຂໍ້ມູນສິນຄ້າ' : 'ເພີ່ມສິນຄ້າໃໝ່'}
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-grow">
              {formError && (
                <div className="bg-red-50 border-l-4 border-red-500 p-3 rounded-r-lg flex items-start text-xs text-red-700">
                  <AlertTriangle className="w-4 h-4 mr-1.5 flex-shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                {/* Product Name */}
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ຊື່ສິນຄ້າ <span className="text-red-500 font-bold">*</span></label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    onBlur={() => {
                      if (!formData.sku.trim() && formData.name.trim()) {
                        generateAutoSKU();
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                    placeholder="ປ້ອນຊື່ສິນຄ້າ..."
                    required
                  />
                </div>

                {/* Product Category (ປະເພດສິນຄ້າ) */}
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    ປະເພດສິນຄ້າ <span className="text-red-500 font-bold">*</span>
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-white"
                  >
                    {PRESET_CATEGORIES.map((cat, idx) => (
                      <option key={idx} value={cat}>
                        🏷️ {cat}
                      </option>
                    ))}
                    <option value="custom">✏️ ກຳນົດປະເພດສິນຄ້າເອງ...</option>
                  </select>

                  {isCustomCategory && (
                    <div className="mt-2 animate-fade-in">
                      <input
                        type="text"
                        value={customCategoryInput}
                        onChange={(e) => setCustomCategoryInput(e.target.value)}
                        placeholder="ປ້ອນຊື່ປະເພດສິນຄ້າໃໝ່..."
                        className="w-full px-3 py-1.5 text-xs border border-amber-300 rounded-lg bg-amber-50/40 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                  )}
                </div>

                {/* Cost Price (ລາຄາຕົ້ນທຶນ) */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    ລາຄາຕົ້ນທຶນ (₭) <span className="text-slate-400 font-normal">(ຕົ້ນທຶນ)</span>
                  </label>
                  <input
                    type="number"
                    name="costPrice"
                    value={formData.costPrice}
                    onChange={handleInputChange}
                    min="0"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                    placeholder="ຕົວຢ່າງ: 50,000"
                  />
                </div>

                {/* Selling Price (ລາຄາຂາຍ) */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    ລາຄາຂາຍ (₭) <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleInputChange}
                    min="0"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-bold text-red-600"
                    placeholder="ຕົວຢ່າງ: 85,000"
                    required
                  />
                </div>

                {/* Dynamic Profit Calculation Banner */}
                {(formSellingPrice > 0 || formCostPrice > 0) && (
                  <div className="col-span-2 bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2">
                      <TrendingUp className={`w-4 h-4 ${formUnitProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`} />
                      <span className="font-semibold text-slate-700">ຄຳນວນກຳໄລຄາດກາ / ຊິ້ນ:</span>
                    </div>
                    <div className="text-right">
                      <span className={`font-bold text-sm ${formUnitProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {formUnitProfit >= 0 ? '+' : ''}{formatPrice(formUnitProfit)}
                      </span>
                      {formSellingPrice > 0 && (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">
                          ({formProfitMargin}%)
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* SKU Code */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-semibold text-gray-700">ລະຫັດ SKU <span className="text-red-500 font-bold">*</span></label>
                    <button
                      type="button"
                      onClick={generateAutoSKU}
                      className="text-[10px] text-red-600 hover:text-red-700 font-extrabold flex items-center gap-0.5 cursor-pointer bg-red-50 px-2 py-0.5 rounded-full hover:scale-105 transition-all"
                    >
                      <Sparkles className="w-3 h-3" />
                      ສ້າງອັດຕະໂນມັດ
                    </button>
                  </div>
                  <input
                    type="text"
                    name="sku"
                    value={formData.sku}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-mono"
                    placeholder="ຕົວຢ່າງ: TSH-WHT-L"
                    required
                  />
                </div>

                {/* Barcode Code (ລະຫັດບາໂຄດ) with Camera Scan Button */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-semibold text-gray-700 flex items-center">
                      <Barcode className="w-3.5 h-3.5 mr-1 text-slate-500" />
                      ລະຫັດບາໂຄດ
                    </label>
                    <div className="flex items-center space-x-1">
                      <button
                        type="button"
                        onClick={generateAutoBarcode}
                        className="text-[10px] text-blue-600 hover:text-blue-700 font-extrabold flex items-center gap-0.5 cursor-pointer bg-blue-50 px-1.5 py-0.5 rounded-full hover:scale-105 transition-all"
                        title="ສ້າງບາໂຄດ 13 ຫຼັກອັດຕະໂນມັດ"
                      >
                        <Sparkles className="w-3 h-3" />
                        ສ້າງບາໂຄດ
                      </button>
                    </div>
                  </div>

                  <div className="relative flex items-center">
                    <input
                      type="text"
                      name="barcode"
                      value={formData.barcode}
                      onChange={handleInputChange}
                      className="w-full pl-3 pr-10 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-mono"
                      placeholder="ສະແກນ ຫຼື ປ້ອນເລກ Barcode..."
                    />
                    <button
                      type="button"
                      onClick={() => setIsScannerOpen(true)}
                      className="absolute right-1 px-2 py-1 bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold rounded-md transition-colors cursor-pointer flex items-center space-x-1"
                      title="ເປີດກ້ອງສະແກນບາໂຄດ"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">ສະແກນ</span>
                    </button>
                  </div>
                </div>

                {/* Stock Quantity */}
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ຈຳນວນໃນຄັງສະຕັອກ <span className="text-red-500 font-bold">*</span></label>
                  <input
                    type="number"
                    name="stock"
                    value={formData.stock}
                    onChange={handleInputChange}
                    min="0"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                    placeholder="ປ້ອນຈຳນວນ..."
                    required
                  />
                </div>

                {/* Description */}
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ລາຍລະອຽດສິນຄ້າ</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={2}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                    placeholder="ປ້ອນລາຍລະອຽດສິນຄ້າ (ຖ້າມີ)..."
                  />
                </div>
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="pt-4 flex justify-end space-x-2 border-t border-slate-100 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  ຍົກເລີກ
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-w-[100px]"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      ກຳລັງບັນທຶກ...
                    </>
                  ) : (
                    'ບັນທຶກຂໍ້ມູນ'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteConfirmOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 p-6 space-y-4 animate-zoom-in">
            <div className="flex items-center space-x-3 text-red-600">
              <AlertTriangle className="w-8 h-8" />
              <h3 className="text-md font-bold">ຢືນຢັນການລົບສິນຄ້າ</h3>
            </div>
            <p className="text-sm text-slate-600">
              ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລົບສິນຄ້ານີ້ອອກຈາກລະບົບ? ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setIsDeleteConfirmOpen(null)}
                className="px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={() => handleDelete(isDeleteConfirmOpen)}
                className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer"
              >
                ຢືນຢັນການລົບ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {isBulkDeleteConfirmOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 p-6 space-y-4 animate-zoom-in">
            <div className="flex items-center space-x-3 text-red-600">
              <AlertTriangle className="w-8 h-8 flex-shrink-0" />
              <h3 className="text-md font-bold">ຢືນຢັນການລົບສິນຄ້າທີ່ເລືອກ</h3>
            </div>
            <p className="text-sm text-slate-600">
              ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລົບສິນຄ້າທີ່ເລືອກໄວ້ຈຳນວນ <strong className="text-red-600 font-bold">{selectedProductIds.length}</strong> ລາຍການອອກຈາກລະບົບ? ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setIsBulkDeleteConfirmOpen(false)}
                disabled={isBulkDeleting}
                className="px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={isBulkDeleting}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50 flex items-center"
              >
                {isBulkDeleting ? 'ກຳລັງລົບ...' : `ຢືນຢັນການລົບ (${selectedProductIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barcode Camera Scanner Modal for Form Input */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={(scannedCode) => {
          setFormData(prev => ({ ...prev, barcode: scannedCode }));
          showSuccess(`ສະແກນ Barcode ສຳເລັດ: ${scannedCode}`);
        }}
      />

      {/* Barcode Camera Scanner Modal for Search Bar */}
      <BarcodeScannerModal
        isOpen={isSearchScannerOpen}
        onClose={() => setIsSearchScannerOpen(false)}
        onScanSuccess={(scannedCode) => {
          setSearchQuery(scannedCode);
          showSuccess(`ຄົ້ນຫາ Barcode: ${scannedCode}`);
        }}
      />
    </div>
  );
}
