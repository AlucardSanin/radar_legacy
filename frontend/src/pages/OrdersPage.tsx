import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import api from '../services/api';
import { Plus, Search, Filter, ChevronRight, Truck, Shield, DollarSign, User, Package, Zap, Printer, Archive, X, AlertTriangle, CheckCircle, Download, FileSpreadsheet, Pencil, Trash2, Store, Phone, Clock, AlertCircle, Eye, Share2 } from 'lucide-react';


import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import Modal from '../components/Modal';
import { useAuth } from '../store/AuthContext';
import Pagination from '../components/Pagination';
import { exportToExcel, exportToPDF, printOrderDirect } from '../utils/exportUtils';

const OrdersPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [decoding, setDecoding] = useState(false);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [showModal, setShowModal] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  const [formData, setFormData] = useState({
    vin_nr: '', brand: '', model: '', sub_model: '', year: '', color: '',
    product_type: '', stock_nr: '', customer_id: '',
    transmission_type: '',
    price: '', core_fee: '0', down_payment: '0',
    shipping_toggle: false, warranty_days: '30',
    status: 'Cotización', payment_method: 'Zelle',
    description: '', product_specs: '', shipping_address: '',
    created_at: new Date().toISOString().slice(0, 16),
    delivered_at: ''
  });

  const toDateTimeLocal = (value?: string | null) => {
    if (!value) return '';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
  };

  const [coreFeeType, setCoreFeeType] = useState('No');
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomerData, setNewCustomerData] = useState({ first_name: '', last_name: '', phone: '', email: '' });
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);


  const [makes, setMakes] = useState<any[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [loadingMakes, setLoadingMakes] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [quickViewOrder, setQuickViewOrder] = useState<any>(null);
  const [showQuickViewModal, setShowQuickViewModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState<any>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimDetails, setClaimDetails] = useState('');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<any>(null);
  const [formStep, setFormStep] = useState(1);
  const [notifyForm, setNotifyForm] = useState({
    message: '',
    customer_response: '',
    contact_channel: 'Llamada saliente',
    contact_reason: 'Seguimiento de entrega',
    contact_result: '',
    next_action: '',
    next_action_at: ''
  });
  const [savingNotify, setSavingNotify] = useState(false);
  const [quickDates, setQuickDates] = useState({ created_at: '', delivered_at: '' });
  const [savingQuickDates, setSavingQuickDates] = useState(false);
  const [detailAccordion, setDetailAccordion] = useState<'dates' | 'notify' | 'history' | null>(null);


  const [orderInvoices, setOrderInvoices] = useState<any[]>([]);
  const [fetchingInvoices, setFetchingInvoices] = useState(false);

  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    status: '',
    brand: '',
    product_type: '',
    date_from: '',
    date_to: '',
  });

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const resetOrderModalState = () => {
    setEditingOrder(null);
    setFormStep(1);
    setCoreFeeType('No');
    setShowNewCustomer(false);
    setShowCustomerDropdown(false);
    setCustomerSearch('');
    setNewCustomerData({ first_name: '', last_name: '', phone: '', email: '' });
    setFormData({
      vin_nr: '',
      brand: '',
      model: '',
      sub_model: '',
      year: '',
      color: '',
      product_type: '',
      stock_nr: '',
      customer_id: '',
      transmission_type: '',
      price: '',
      core_fee: '0',
      down_payment: '0',
      shipping_toggle: false,
      warranty_days: '30',
      status: 'Cotización',
      payment_method: 'Zelle',
      description: '',
      product_specs: '',
      shipping_address: '',
      created_at: new Date().toISOString().slice(0, 16),
      delivered_at: ''
    });
  };

  const closeOrderModal = () => {
    setShowModal(false);
    resetOrderModalState();
  };

  useEffect(() => {
    fetchOrders();
    fetchCustomers();
  }, [page, search, showArchived, filters]);




  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchOrders();
    }, 300000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [page, search, showArchived, filters]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showModal || showDeleteModal || showClaimModal) return;
      if (selectedOrder) {
        setSelectedOrder(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedOrder, showModal, showDeleteModal, showClaimModal]);

  useEffect(() => {
    if (selectedOrder) {
      document.body.classList.add('modal-open');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.classList.remove('modal-open');
      document.body.style.overflow = '';
    }

    return () => {
      document.body.classList.remove('modal-open');
      document.body.style.overflow = '';
    };
  }, [selectedOrder]);

  useEffect(() => {
    if (!selectedOrder) {
      setDetailAccordion(null);
    }
  }, [selectedOrder]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params: any = { search, page, limit: 10 };
      if (showArchived) params.status = 'Archivado';
      else if (filters.status) params.status = filters.status;
      if (filters.brand) params.brand = filters.brand;
      if (filters.product_type) params.product_type = filters.product_type;
      if (filters.date_from) params.date_from = filters.date_from;
      if (filters.date_to) params.date_to = filters.date_to;
      const response = await api.get('/orders', { params });
      const sorted = [...(response.data.data || [])].sort((a: any, b: any) => {
        const da = new Date(a.created_at || 0).getTime();
        const db = new Date(b.created_at || 0).getTime();
        if (db !== da) return db - da;
        return (b.id || 0) - (a.id || 0);
      });
      setOrders(sorted);
      setTotalPages(response.data.meta.last_page);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // Reset page when searching or filters change
  useEffect(() => {
    setPage(1);
  }, [search, filters]);

  // Sync search state with URL params (Deep Linking)
  useEffect(() => {
    const s = searchParams.get('search');
    if (s !== null) {
      setSearch(s);
    }
  }, [searchParams]);

  const fetchAllForExport = async (): Promise<any[]> => {
    try {
      const params: any = { search, page: 1, limit: 5000 };
      if (showArchived) params.status = 'Archivado';
      else if (filters.status) params.status = filters.status;
      if (filters.brand) params.brand = filters.brand;
      if (filters.product_type) params.product_type = filters.product_type;
      if (filters.date_from) params.date_from = filters.date_from;
      if (filters.date_to) params.date_to = filters.date_to;
      const res = await api.get('/orders', { params });
      return res.data.data;
    } catch {
      return [];
    }
  };





  const handleExportExcel = async () => {
    toast.loading('Descargando CSV...', { id: 'export' });
    try {
      const data = await fetchAllForExport();
      if (!data.length) { toast.error('No hay datos para exportar', { id: 'export' }); return; }
      const enriched = data.map(o => ({ ...o, cliente: `${o.first_name || ''} ${o.last_name || ''}`.trim() }));
      const cols = [
        { header: 'Código', key: 'order_code' },
        { header: 'Fecha', key: 'created_at', formatter: (v: string) => v ? new Date(v).toLocaleDateString('es-ES') : '-' },
        { header: 'Cliente', key: 'cliente' },
        { header: 'Año', key: 'year' },
        { header: 'Marca', key: 'brand' },
        { header: 'Modelo', key: 'model' },
        { header: 'Tipo Pieza', key: 'product_type' },
        { header: 'Specs', key: 'product_specs' },
        { header: 'Precio', key: 'price', formatter: (v: number) => `$${v}` },
        { header: 'Abono', key: 'down_payment', formatter: (v: number) => `$${v}` },
        { header: 'Pago', key: 'payment_method' },
        { header: 'Garantía (días)', key: 'warranty_days' },
        { header: 'Estado', key: 'status' },
        { header: 'Operador', key: 'user_name' },
      ];
      exportToExcel(enriched, cols, `ordenes_${new Date().toISOString().slice(0,10)}`);
      toast.success(`✅ ${data.length} órdenes descargadas como CSV`, { id: 'export' });
    } catch (err: any) {
      console.error('[Export Excel]', err);
      toast.error('Error: ' + (err?.message || 'Error desconocido'), { id: 'export' });
    }
  };

  const handleExportPDF = async () => {
    toast.loading('Preparando reporte...', { id: 'export' });
    try {
      const data = await fetchAllForExport();
      if (!data.length) { toast.error('No hay datos para exportar', { id: 'export' }); return; }
      const enriched = data.map(o => ({ ...o, cliente: `${o.first_name || ''} ${o.last_name || ''}`.trim() }));
      const cols = [
        { header: 'Código', key: 'order_code' },
        { header: 'Fecha', key: 'created_at', formatter: (v: string) => v ? new Date(v).toLocaleDateString('es-ES') : '-' },
        { header: 'Cliente', key: 'cliente' },
        { header: 'Año', key: 'year' },
        { header: 'Marca', key: 'brand' },
        { header: 'Modelo', key: 'model' },
        { header: 'Tipo', key: 'product_type' },
        { header: 'Precio', key: 'price', formatter: (v: number) => `$${v}` },
        { header: 'Estado', key: 'status' },
        { header: 'Operador', key: 'user_name' },
      ];
      exportToPDF(enriched, cols, `ordenes_${new Date().toISOString().slice(0,10)}`, 'Reporte de Órdenes — RADAR V2');
      toast.success('✅ Reporte listo — usa Ctrl+P para guardar como PDF', { id: 'export', duration: 6000 });
    } catch (err: any) {
      console.error('[Export PDF]', err);
      toast.error('Error: ' + (err?.message || 'Error desconocido'), { id: 'export' });
    }
  };


  
  const fetchCustomers = async () => {
    try {
      const response = await api.get('/customers');
      const payload = response.data;
      if (Array.isArray(payload)) {
        setCustomers(payload);
      } else {
        setCustomers(payload?.data || []);
      }
    } catch (error) {
      console.error(error);
      setCustomers([]);
    }
  };

  const handleOpenDetail = async (order: any) => {
    fetchOrderInvoices(order.id);
    try {
      setLoading(true);
      const response = await api.get(`/orders/${order.id}`);
      const freshOrder = {
        ...order,
        ...(response.data?.order || {}),
        customer_phone: response.data?.order?.phone || order.customer_phone,
        user_name: response.data?.order?.agent_name || order.user_name
      };
      setSelectedOrderDetail(response.data);
      setSelectedOrder(freshOrder);
      setQuickDates({
        created_at: toDateTimeLocal(freshOrder.created_at),
        delivered_at: toDateTimeLocal(freshOrder.delivered_at)
      });
      const latestNotification = response.data?.customer_notifications?.[0];
      setNotifyForm({
        message: latestNotification?.message || '',
        customer_response: latestNotification?.customer_response || '',
        contact_channel: latestNotification?.contact_channel || 'Llamada saliente',
        contact_reason: latestNotification?.contact_reason || 'Seguimiento de entrega',
        contact_result: latestNotification?.contact_result || '',
        next_action: latestNotification?.next_action || '',
        next_action_at: latestNotification?.next_action_at ? toDateTimeLocal(latestNotification.next_action_at) : ''
      });
    } catch (error) {
      toast.error('Error al cargar detalles del cliente');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCustomerNotification = async () => {
    if (!selectedOrder?.id) return;

    if (!notifyForm.message.trim()) {
      toast.error('Debes escribir el mensaje comunicado al cliente.');
      return;
    }

    if (!notifyForm.customer_response.trim()) {
      toast.error('Debes registrar la respuesta del cliente.');
      return;
    }

    if (!notifyForm.contact_result.trim()) {
      toast.error('Debes registrar el resultado de la gestión.');
      return;
    }

    try {
      setSavingNotify(true);
      const response = await api.post(`/orders/${selectedOrder.id}/customer-notification`, {
        message: notifyForm.message,
        customer_response: notifyForm.customer_response,
        contact_channel: notifyForm.contact_channel,
        contact_reason: notifyForm.contact_reason,
        contact_result: notifyForm.contact_result,
        next_action: notifyForm.next_action,
        next_action_at: notifyForm.next_action_at || null
      });

      const newRecord = response.data?.record;
      if (newRecord) {
        setSelectedOrderDetail((prev: any) => ({
          ...prev,
          customer_notifications: [newRecord, ...(prev?.customer_notifications || [])]
        }));
      }

      setNotifyForm((prev) => ({
        ...prev,
        customer_response: '',
        contact_result: '',
        next_action: '',
        next_action_at: ''
      }));

      toast.success('Notificación al cliente guardada');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Error al guardar notificación al cliente');
    } finally {
      setSavingNotify(false);
    }
  };

  const handleSaveQuickDates = async () => {
    if (!selectedOrder?.id) return;

    try {
      setSavingQuickDates(true);
      await api.put(`/orders/${selectedOrder.id}`, {
        created_at: quickDates.created_at || null,
        delivered_at: quickDates.delivered_at || ''
      });

      setSelectedOrder((prev: any) => prev ? {
        ...prev,
        created_at: quickDates.created_at || prev.created_at,
        delivered_at: quickDates.delivered_at || null
      } : prev);

      setOrders((prev: any[]) => prev.map((o: any) => {
        if (o.id !== selectedOrder.id) return o;
        return {
          ...o,
          created_at: quickDates.created_at || o.created_at,
          delivered_at: quickDates.delivered_at || null
        };
      }));

      toast.success('Fechas actualizadas correctamente');
      fetchOrders();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Error al actualizar fechas');
    } finally {
      setSavingQuickDates(false);
    }
  };


  const fetchMakes = async () => {
    if (makes.length > 0) return;
    setLoadingMakes(true);
    try {
      const resp = await api.get('/vin/makes');
      setMakes(resp.data);
    } catch (err) {
      console.error('Error fetching makes');
    } finally {
      setLoadingMakes(false);
    }
  };

  const fetchModels = async (make: string, year: string) => {
    if (!make || !year) {
      setModels([]);
      return;
    }
    setLoadingModels(true);
    try {
      const resp = await api.get(`/vin/models/${make}/${year}`);
      setModels(resp.data);
    } catch (err) {
      console.error('Error fetching models');
      setModels([]);
    } finally {
      setLoadingModels(false);
    }
  };

  // Helper for sequential reset
  const handleYearChange = (val: string) => {
    setFormData(prev => ({ ...prev, year: val, brand: '', model: '' }));
    setModels([]);
    if (val.length >= 4) fetchMakes();
  };

  const handleBrandChange = (val: string) => {
    setFormData(prev => ({ ...prev, brand: val, model: '' }));
    if (formData.year) fetchModels(val, formData.year);
  };

  const handleDecodeVIN = async () => {
    if (formData.vin_nr.length < 8) return;
    setDecoding(true);
    try {
      const resp = await api.get(`/vin/decode/${formData.vin_nr}`);
      const { brand, model, year } = resp.data;
      
      if (brand) {
        setMakes(prev => prev.some(m => m.name === brand) ? prev : [...prev, { id: 'decoded_make', name: brand }]);
      }
      if (model) {
        setModels(prev => prev.some(m => m.name === model) ? prev : [...prev, { id: 'decoded_model', name: model }]);
      }

      setFormData(prev => ({
        ...prev,
        brand: brand || prev.brand,
        model: model || prev.model,
        year: year || prev.year
      }));
    } catch (err) {
      console.warn('Could not decode VIN');
    } finally {
      setDecoding(false);
    }
  };

  // Trigger decode on 17 chars
  useEffect(() => {
    if (formData.vin_nr.length === 17) {
      handleDecodeVIN();
    }
  }, [formData.vin_nr]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Cotización': return '#a6a6a6';
      case 'Pagado': return '#10b981';
      case 'En Preparación': return '#3b82f6';
      case 'Listo para Despacho': return '#06b6d4';
      case 'Listo para Retiro': return '#8b5cf6';

      case 'En Camino': return '#f97316';
      case 'Entregado': return '#14b8a6';
      case 'Reclamo': return '#ef4444';
      case 'Cancelado': return '#ef4444';
      case 'Reembolsado': return '#f59e0b';
      case 'Archivado': return '#64748b';
      default: return 'var(--text-secondary)';
    }
  };



  const handlePriceChange = (val: string) => {
    let w = '30';
    const p = parseFloat(val);
    if (!isNaN(p)) {
      if (p >= 1500) w = '90';
      else if (p >= 1000) w = '60';
    }
    setFormData(prev => ({ ...prev, price: val, warranty_days: w }));
  };

  const parseTransmissionSpecs = (specs?: string | null) => {
    const raw = String(specs || '').trim();
    if (!raw) return { transmission_type: '', drivetrain: '' };

    const byPipe = raw.split('|').map(s => s.trim()).filter(Boolean);
    if (byPipe.length >= 2) {
      return {
        transmission_type: byPipe[0].toUpperCase(),
        drivetrain: byPipe.slice(1).join(' | ')
      };
    }

    const upper = raw.toUpperCase();
    if (upper === 'AT' || upper === 'MT') {
      return { transmission_type: upper, drivetrain: '' };
    }

    return { transmission_type: '', drivetrain: raw };
  };

  const formatMoney = (value: any) => `$${Number(value || 0).toFixed(2)}`;

  const buildQuickShareMessage = (order: any) => {
    const parsedTransmission = order?.product_type === 'Transmission'
      ? parseTransmissionSpecs(order.product_specs)
      : { transmission_type: '', drivetrain: '' };
    const transmissionType = order?.transmission_type || parsedTransmission.transmission_type || '-';
    const total = Number(order?.price || 0) + Number(order?.core_fee || 0);
    const pending = total - Number(order?.down_payment || 0);

    return [
      `RADAR - Vista rapida ${order?.order_code || ''}`,
      '',
      'Vehiculo:',
      `- ${order?.year || '-'} ${order?.brand || '-'} ${order?.model || '-'}`,
      `- Sub-modelo: ${order?.sub_model || '-'}`,
      `- Tipo pieza: ${order?.product_type || '-'}`,
      `- AT/MT: ${order?.product_type === 'Transmission' ? transmissionType : '-'}`,
      `- VIN: ${order?.vin_nr || '-'}`,
      `- Descripcion: ${order?.description || '-'}`,
      '',
      'Cliente:',
      `- Nombre: ${order?.first_name || '-'} ${order?.last_name || ''}`.trim(),
      `- Telefono: ${order?.customer_phone || '-'}`,
      `- Email: ${order?.customer_email || '-'}`,
      '',
      'Finanzas:',
      `- Precio pieza: ${formatMoney(order?.price)}`,
      `- Core fee: ${formatMoney(order?.core_fee)}`,
      `- Total: ${formatMoney(total)}`,
      `- Abono: ${formatMoney(order?.down_payment)}`,
      `- Pendiente: ${formatMoney(pending)}`,
      `- Metodo de pago: ${order?.payment_method || '-'}`,
      `- Estado: ${order?.status || '-'}`
    ].join('\n');
  };

  const handleOpenQuickView = (order: any) => {
    setQuickViewOrder(order);
    setShowQuickViewModal(true);
  };

  const handleCopyQuickView = async () => {
    if (!quickViewOrder) return;
    try {
      await navigator.clipboard.writeText(buildQuickShareMessage(quickViewOrder));
      toast.success('Resumen copiado para compartir');
    } catch {
      toast.error('No se pudo copiar el resumen');
    }
  };

  const handleWhatsAppQuickView = () => {
    if (!quickViewOrder) return;
    const text = buildQuickShareMessage(quickViewOrder);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleCreateCustomer = async () => {
    if(!newCustomerData.first_name || !newCustomerData.last_name || !newCustomerData.phone) {
      toast.error('Nombre, Apellido y Teléfono son obligatorios');
      return;
    }
    setCreatingCustomer(true);
    try {
      const resp = await api.post('/customers', newCustomerData);
      // Depending on API response, fallback manually if id is not directly in .customer
      const newCust = resp.data.customer || { id: resp.data.id || Date.now(), ...newCustomerData };
      setCustomers(prev => [{ ...newCust, id: newCust.id }, ...prev]);
      setFormData(prev => ({ ...prev, customer_id: newCust.id.toString() }));
      setShowNewCustomer(false);
      setNewCustomerData({ first_name: '', last_name: '', phone: '', email: '' });
      setCustomerSearch(`${newCustomerData.first_name} ${newCustomerData.last_name}`);
      setShowCustomerDropdown(false);
      toast.success('Cliente creado y asignado');
    } catch(err) {
      toast.error('Error al crear cliente');
    } finally {
      setCreatingCustomer(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...formData,
      product_specs: formData.product_type === 'Transmission'
        ? [formData.transmission_type, formData.product_specs].filter(Boolean).join(' | ')
        : formData.product_specs,
      year: parseInt(formData.year) || 0,
      price: parseFloat(formData.price) || 0,
      core_fee: parseFloat(formData.core_fee) || 0,
      down_payment: parseFloat(formData.down_payment) || 0,
      warranty_days: parseInt(formData.warranty_days) || 30
    };

    try {
      if (editingOrder) {
        await api.put(`/orders/${editingOrder.id}`, payload);
        toast.success('Orden actualizada correctamente');
      } else {
        await api.post('/orders', payload);
        toast.success('Orden creada exitosamente');
      }
      closeOrderModal();
      fetchOrders();
    } catch (error) {
      toast.error('Error al crear orden');
    }
  };

  const handlePrint = async (orderId: number, type: 'label' | 'invoice') => {
    const orderToPrint = orders.find(o => o.id === orderId) || selectedOrder;
    if (!orderToPrint) {
      toast.error('No se pudo encontrar la información de la orden');
      return;
    }
    
    toast.loading(`Generando ${type === 'label' ? 'Etiqueta' : 'Factura'}...`, { id: 'print', duration: 1000 });
    printOrderDirect(orderToPrint, type, api, user?.id);
    
    if (type === 'invoice') {
      // Refresh invoice list to lock the button
      setTimeout(() => fetchOrderInvoices(orderId), 2000);
    }
  };

  const fetchOrderInvoices = async (orderId: number) => {
    setFetchingInvoices(true);
    try {
      const resp = await api.get(`/invoices/order/${orderId}`);
      setOrderInvoices(resp.data);
    } catch (err) {
      console.error('Error fetching order invoices');
    } finally {
      setFetchingInvoices(false);
    }
  };

  const handleValidatePayment = async (orderId: number) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: 'Pagado' });
      toast.success('Pago validado exitosamente');
      setSelectedOrder((prev: any) => prev ? {...prev, status: 'Pagado'} : null);
      fetchOrders();
    } catch (err) {
      toast.error('Error al validar pago');
    }
  };

  const handleChangeStatus = async (orderId: number, newStatus: string) => {
    if (newStatus.toLowerCase() === 'reclamo') {
      setShowClaimModal(true);
      return;
    }

    // If moving AWAY from reclamo
    if (selectedOrder?.status?.toLowerCase() === 'reclamo') {
      if (!confirm('Esta acción marcará el reclamo vinculado como RESUELTO. ¿Desea continuar?')) return;
    }

    await executeStatusChange(orderId, newStatus);
  };

  const executeStatusChange = async (orderId: number, newStatus: string, claimReasonStr?: string) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: newStatus, claim_reason: claimReasonStr });
      toast.success('Estado actualizado correctamente');
      
      if (newStatus === 'Archivado') {
        setSelectedOrder(null);
      } else {
        setSelectedOrder((prev: any) => prev ? {...prev, status: newStatus, claim_reason: claimReasonStr || prev.claim_reason} : null);
      }
      
      fetchOrders();
    } catch (err) {
      toast.error('Error al actualizar el estado');
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimDetails.trim()) {
      toast.error('Escriba el motivo del reclamo');
      return;
    }
    if (selectedOrder) {
      await executeStatusChange(selectedOrder.id, 'reclamo', claimDetails);
      setShowClaimModal(false);
      setClaimDetails('');
    }
  };

  const handleArchive = async (orderId: number) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: 'Archivado' });
      toast.success('Orden archivada');
      setSelectedOrder(null);
      fetchOrders();
    } catch (err) {
      toast.error('Error al archivar');
    }
  };

  const canRegisterCustomerNotification = (status?: string) => {
    const s = (status || '').toLowerCase();
    return (
      s.includes('listo para despacho') ||
      s.includes('listo para retiro') ||
      s.includes('listo para entregar') ||
      s.includes('lista para entregar')
    );
  };

  const NOTIFY_CHANNELS = ['Llamada saliente', 'Llamada entrante', 'WhatsApp', 'SMS', 'Email'];
  const NOTIFY_REASONS = [
    'Seguimiento de entrega',
    'Confirmación de retiro',
    'Reprogramación',
    'Solicitud de documentos',
    'Cobro pendiente',
    'Cierre de orden'
  ];
  const NOTIFY_RESULTS = [
    'Contactado y confirma',
    'No contesta',
    'Reprogramó',
    'Solicita devolución de llamada',
    'Número incorrecto',
    'Rechaza propuesta',
    'Pendiente de confirmar'
  ];

  const buildNotifyTemplate = (reason: string) => {
    const templates: Record<string, string> = {
      'Seguimiento de entrega': 'Se informa al cliente el estado actual de su orden y ventana estimada de entrega.',
      'Confirmación de retiro': 'Se notifica al cliente que la orden está lista para retiro y se solicita confirmación de hora.',
      'Reprogramación': 'Se informa ajuste de fecha/hora de entrega y se solicita validación de disponibilidad.',
      'Solicitud de documentos': 'Se solicita al cliente enviar la documentación requerida para completar el proceso.',
      'Cobro pendiente': 'Se comunica al cliente saldo pendiente y métodos de pago disponibles.',
      'Cierre de orden': 'Se confirma cierre operativo de la orden y satisfacción del cliente con la gestión.'
    };

    return templates[reason] || '';
  };

  return (
    <div className="orders-page fade-in">
      <header className="page-header">
        <div className="page-header-copy">
          <h1 className="font-outfit" style={{ fontSize: '2rem' }}>Gestión de Órdenes</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Replica del sistema RSY con soporte CRM, Logística y NHTSA.</p>
        </div>
        <div className="page-header-actions">
          <button
            className="btn btn-secondary btn-excel"
            onClick={handleExportExcel}
          >
            <FileSpreadsheet size={18} /> Excel
          </button>
          <button
            className="btn btn-secondary btn-pdf"
            onClick={handleExportPDF}
          >
            <Download size={18} /> PDF
          </button>
          <button className="btn btn-primary btn-add-order" onClick={() => { resetOrderModalState(); setShowModal(true); }}>
            <Plus size={20} />
            <span>Nueva Orden</span>
          </button>
        </div>
      </header>

      <div className="glass-card actions-row" style={{ padding: '1.5rem', marginBottom: '1rem' }}>
        <button 
          className={`btn ${showArchived ? 'btn-primary' : 'btn-secondary'}`} 
          onClick={() => setShowArchived(!showArchived)}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', whiteSpace: 'nowrap' }}
        >
          <Archive size={18} />
          <span>{showArchived ? 'Ver Activas' : 'Ver Archivadas'}</span>
        </button>
        <div style={{ flex: 1, position: 'relative' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            className="input-field" 
            placeholder="Buscar por nombre, teléfono, marca, modelo, año o tipo de pieza..." 
            style={{ paddingLeft: '40px' }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          className="btn btn-secondary"
          onClick={() => setShowFilters(!showFilters)}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', position: 'relative', whiteSpace: 'nowrap' }}
        >
          <Filter size={18} />
          <span>Filtros</span>
          {activeFilterCount > 0 && (
            <span style={{
              position: 'absolute', top: '-6px', right: '-6px',
              background: 'var(--gradient-primary)', color: 'white',
              borderRadius: '50%', width: '18px', height: '18px',
              fontSize: '0.65rem', fontWeight: 700,
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>{activeFilterCount}</span>
          )}
        </button>
        {activeFilterCount > 0 && (
          <button
            className="btn btn-secondary"
            onClick={() => setFilters({ status: '', brand: '', product_type: '', date_from: '', date_to: '' })}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)', whiteSpace: 'nowrap' }}
          >
            <X size={16} /> Limpiar
          </button>
        )}
      </div>

      {/* Expandable Filter Panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            style={{ overflow: 'hidden', marginBottom: '1rem' }}
          >
            <div className="glass-card filter-panel" style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', alignItems: 'end' }}>
              {/* Status */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.4rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Estado</label>
                <select className="input-field" value={filters.status} onChange={e => setFilters(f => ({...f, status: e.target.value}))}>
                  <option value="">Todos</option>
                  <option value="Cotización">Cotización</option>
                  <option value="Pagado">Pagado</option>
                  <option value="En Preparación">En Preparación</option>
                  <option value="Listo para Despacho">Listo para Despacho</option>
                  <option value="Listo para Retiro">Listo para Retiro</option>
                  <option value="En Camino">En Camino</option>

                  <option value="Entregado">Entregado</option>
                  <option value="Reclamo">Reclamo</option>
                  <option value="Cancelado">Cancelado</option>
                  <option value="Reembolsado">Reembolsado</option>
                </select>

              </div>
              {/* Brand */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.4rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Marca</label>
                <select className="input-field" value={filters.brand} onChange={e => setFilters(f => ({...f, brand: e.target.value}))}>
                  <option value="">Todas</option>
                  {[...new Set(orders.map((o: any) => o.brand).filter(Boolean))].sort().map((b: any) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              {/* Product Type */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.4rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Tipo de Pieza</label>
                <select className="input-field" value={filters.product_type} onChange={e => setFilters(f => ({...f, product_type: e.target.value}))}>
                  <option value="">Todos</option>
                  <option value="Engine">Engine</option>
                  <option value="Transmission">Transmission</option>
                  <option value="Transfer Case">Transfer Case</option>
                  <option value="Differential">Differential</option>
                </select>
              </div>
              {/* Date From */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.4rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Desde</label>
                <input type="date" className="input-field" value={filters.date_from} onChange={e => setFilters(f => ({...f, date_from: e.target.value}))} />
              </div>
              {/* Date To */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.4rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Hasta</label>
                <input type="date" className="input-field" value={filters.date_to} onChange={e => setFilters(f => ({...f, date_to: e.target.value}))} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="glass-card data-table-wrap">
        {!isMobile ? (
          <table className="data-table" style={{ minWidth: '1000px' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--glass-border)' }}>
                <th style={{ textAlign: 'left', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Date</th>
                <th style={{ textAlign: 'left', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Customer</th>
                <th style={{ textAlign: 'left', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Year</th>
                <th style={{ textAlign: 'left', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Make</th>
                <th style={{ textAlign: 'left', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Model</th>
                <th style={{ textAlign: 'left', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Type</th>
                <th style={{ textAlign: 'left', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Details</th>
                <th style={{ textAlign: 'left', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Price</th>
                <th style={{ textAlign: 'left', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Status</th>
                <th style={{ textAlign: 'center', padding: '1.25rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => <tr key={i}><td colSpan={10} style={{ padding: '1.5rem' }}><div className="skeleton" style={{ height: '30px' }} /></td></tr>)
              ) : orders.map(order => (
                <tr 
                  key={order.id} 
                  className="clickable-row" 
                  onClick={() => handleOpenDetail(order)}
                  style={{ borderBottom: '1px solid var(--glass-border)', cursor: 'pointer' }}
                >
                  <td style={{ padding: '1.25rem 1rem', fontSize: '0.875rem' }}>{new Date(order.created_at).toLocaleDateString()}</td>
                  <td style={{ padding: '1.25rem 1rem', fontWeight: 500 }}>{order.first_name} {order.last_name}</td>
                  <td style={{ padding: '1.25rem 1rem' }}>{order.year}</td>
                  <td style={{ padding: '1.25rem 1rem' }}>{order.brand}</td>
                  <td style={{ padding: '1.25rem 1rem' }}>{order.model}</td>
                  <td style={{ padding: '1.25rem 1rem', fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {order.shipping_toggle ? <Truck size={14} color="#10b981" /> : <Store size={14} color="#8b5cf6" />}
                      {order.product_type}
                    </div>
                  </td>
                  <td style={{ padding: '1.25rem 1rem', fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {order.product_specs || '-'}
                  </td>
                  <td style={{ padding: '1.25rem 1rem', fontWeight: 600 }}>${order.price}</td>
                  <td style={{ padding: '1.25rem 1rem' }}>
                    <span style={{ 
                      padding: '4px 12px', 
                      borderRadius: '20px', 
                      fontSize: '0.7rem', 
                      fontWeight: 600,
                      background: `${getStatusColor(order.status)}15`,
                      color: getStatusColor(order.status),
                      border: `1px solid ${getStatusColor(order.status)}30`
                    }}>
                      {order.status}
                    </span>
                  </td>
                  <td style={{ padding: '1.25rem 1rem', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center' }}>
                      {order.status === 'Por Validar' && (
                        <motion.div animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.5 }} title="Pago pendiente" style={{ color: '#ffcc00' }}>
                          <AlertTriangle size={16} />
                        </motion.div>
                      )}
                      <button 
                        className="btn btn-secondary btn-icon" 
                        title="Editar"
                        aria-label="Editar orden"
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          setEditingOrder(order); 
                          if (order.brand) setMakes([{ id: 'current', name: order.brand }]);
                          if (order.model) setModels([{ id: 'current', name: order.model }]);
                          const parsedTransmission = order.product_type === 'Transmission'
                            ? parseTransmissionSpecs(order.product_specs)
                            : { transmission_type: '', drivetrain: order.product_specs || '' };
                          
                          setFormData({
                            vin_nr: order.vin_nr || '',
                            brand: order.brand || '',
                            model: order.model || '',
                            sub_model: order.sub_model || '',
                            year: order.year?.toString() || '',
                            color: order.color || '',
                            product_type: order.product_type || '',
                            stock_nr: order.stock_nr || '',
                            customer_id: order.customer_id?.toString() || '',
                            transmission_type: parsedTransmission.transmission_type,
                            price: order.price?.toString() || '',
                            core_fee: order.core_fee?.toString() || '0',
                            down_payment: order.down_payment?.toString() || '0',
                            shipping_toggle: order.shipping_toggle === 1,
                            warranty_days: order.warranty_days?.toString() || '30',
                            status: order.status || 'Por Validar',
                            payment_method: order.payment_method || 'Zelle',
                            description: order.description || '',
                            product_specs: parsedTransmission.drivetrain,
                            shipping_address: order.shipping_address || '',
                            created_at: toDateTimeLocal(order.created_at) || new Date().toISOString().slice(0, 16),
                            delivered_at: toDateTimeLocal(order.delivered_at)
                          });
                          setCustomerSearch(order.first_name ? `${order.first_name} ${order.last_name}` : '');
                          setShowModal(true);
                          fetchMakes();
                          if (order.brand && order.year) {
                            fetchModels(order.brand, order.year.toString());
                          }
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button className="btn btn-secondary btn-icon" aria-label="Imprimir etiqueta" title="Imprimir etiqueta" onClick={(e) => { e.stopPropagation(); handlePrint(order.id, 'label'); }}><Printer size={14} /></button>
                      <button className="btn btn-secondary btn-icon" title="Vista rápida" aria-label="Abrir vista rápida" onClick={(e) => { e.stopPropagation(); handleOpenQuickView(order); }}><Eye size={14} /></button>
                      <button className="btn btn-secondary btn-icon" title="Ver detalle" aria-label="Ver detalle de orden" onClick={(e) => { e.stopPropagation(); handleOpenDetail(order); }}><ChevronRight size={16} /></button>
                      {user?.role === 'admin' && (
                        <button 
                          className="btn btn-secondary btn-icon" 
                          style={{ color: 'var(--danger)' }} 
                          title="Eliminar orden"
                          aria-label="Eliminar orden"
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setOrderToDelete(order);
                            setShowDeleteModal(true);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1rem' }}>
            {loading ? (
              Array(3).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: '120px', borderRadius: '16px' }} />)
            ) : orders.map(order => (
              <motion.div 
                key={order.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                onClick={() => handleOpenDetail(order)}
                className="glass-card"
                style={{ padding: '1.25rem', borderLeft: `4px solid ${getStatusColor(order.status)}` }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                   <div>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase' }}>{order.order_code}</span>
                      <p style={{ fontSize: '1rem', fontWeight: 800, margin: '2px 0' }}>{order.brand} {order.model} {order.year}</p>
                   </div>
                   <span style={{ 
                      padding: '4px 10px', borderRadius: '12px', fontSize: '0.65rem', fontWeight: 700,
                      background: `${getStatusColor(order.status)}15`, color: getStatusColor(order.status)
                   }}>{order.status}</span>
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                   <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-primary font-black text-xs">
                         {order.first_name?.[0]}
                      </div>
                      <span className="text-sm font-medium">{order.first_name} {order.last_name}</span>
                   </div>
                   <span className="text-lg font-black">${order.price}</span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <Pagination 
        currentPage={page}
        totalPages={totalPages}
        onPageChange={(p) => setPage(p)}
      />

      {/* Order Detail Drawer */}
      {selectedOrder && createPortal(
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => setSelectedOrder(null)}
              transition={{ duration: 0.15 }}
              className="modal-overlay"
              style={{
                position: 'fixed',
                inset: 0,
                display: 'flex',
                alignItems: isMobile ? 'stretch' : 'center',
                justifyContent: 'center',
                padding: isMobile ? 0 : '1rem',
                overflowY: 'auto',
                overflowX: 'hidden',
                contain: 'none',
                zIndex: 1300
              }}
            >
              <motion.div 
                initial={isMobile ? { y: '100%' } : { opacity: 0, y: 12, scale: 0.985 }}
                animate={isMobile ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="orders-detail-drawer"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Detalle de orden"
                style={{ 
                  position: 'relative',
                  width: isMobile ? '100%' : '95%', 
                  height: isMobile ? '100dvh' : 'auto',
                  maxWidth: isMobile ? 'none' : '900px', 
                  maxHeight: isMobile ? '100dvh' : 'calc(100dvh - 2rem)',
                  margin: isMobile ? 0 : 'auto',
                  padding: isMobile ? '1rem' : '2rem', 
                  overflowY: 'auto',
                  zIndex: 1301
                }}
              >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 className="font-outfit" style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  Detalle de Orden <span style={{ fontSize: '1.25rem', color: 'var(--accent-primary)' }}>{selectedOrder.order_code}</span>
                </h2>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  {selectedOrder.status === 'Por Validar' && user?.role === 'admin' && (
                    <button className="btn btn-primary" onClick={() => handleValidatePayment(selectedOrder.id)} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', background: '#10b981', color: 'white', border: 'none' }}>
                      <CheckCircle size={16}/> Validar Pago
                    </button>
                  )}
                  <select 
                    value={selectedOrder.status}
                    onChange={(e) => handleChangeStatus(selectedOrder.id, e.target.value)}
                    style={{ 
                      padding: '4px 30px 4px 16px', borderRadius: '20px', fontSize: '0.875rem', fontWeight: 600,
                      background: `${getStatusColor(selectedOrder.status)}20`, color: getStatusColor(selectedOrder.status),
                      border: `1px solid ${getStatusColor(selectedOrder.status)}40`,
                      outline: 'none', cursor: 'pointer'
                    }}
                  >
                    <option value="Cotización" style={{ background: '#1f1f2e', color: 'white' }}>Cotización</option>
                    <option value="Pagado" style={{ background: '#1f1f2e', color: 'white' }}>Pagado</option>
                    <option value="En Preparación" style={{ background: '#1f1f2e', color: 'white' }}>En Preparación</option>
                    <option value="Listo para Despacho" style={{ background: '#1f1f2e', color: 'white' }}>Listo para Despacho</option>
                    <option value="Listo para Retiro" style={{ background: '#1f1f2e', color: 'white' }}>Listo para Retiro</option>
                    <option value="En Camino" style={{ background: '#1f1f2e', color: 'white' }}>En Camino</option>

                    <option value="Entregado" style={{ background: '#1f1f2e', color: 'white' }}>Entregado</option>
                    <option value="Reclamo" style={{ background: '#1f1f2e', color: 'white' }}>Reclamo</option>
                    <option value="Cancelado" style={{ background: '#1f1f2e', color: 'white' }}>Cancelado</option>
                    <option value="Reembolsado" style={{ background: '#1f1f2e', color: 'white' }}>Reembolsado</option>
                    <option value="Archivado" style={{ background: '#1f1f2e', color: 'white' }}>Archivado</option>

                  </select>
                  <button className="btn btn-secondary" style={{ padding: '0.5rem' }} onClick={() => setSelectedOrder(null)}><X size={20} /></button>
                </div>
              </div>

              <div className="grid-responsive" style={{ gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <div className="glass-card" style={{ padding: isMobile ? '1rem' : '1.25rem', background: 'rgba(255,255,255,0.02)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', color: 'var(--accent-primary)' }}>
                    <DollarSign size={18}/>
                    <span style={{ fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Resumen Financiero</span>
                  </div>

                  <div style={{ marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.5rem' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Progreso de Pago</span>
                      <span style={{ fontWeight: 600 }}>{Math.min(100, Math.round((Number(selectedOrder.down_payment) / (Number(selectedOrder.price) + Number(selectedOrder.core_fee))) * 100))}%</span>
                    </div>
                    <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', overflow: 'hidden' }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, (Number(selectedOrder.down_payment) / (Number(selectedOrder.price) + Number(selectedOrder.core_fee))) * 100)}%` }}
                        style={{ height: '100%', background: 'var(--gradient-primary)' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Total:</span>
                      <span style={{ fontWeight: 700 }}>${(Number(selectedOrder.price) + Number(selectedOrder.core_fee)).toFixed(2)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Abonado:</span>
                      <span style={{ color: '#10b981', fontWeight: 600 }}>-${Number(selectedOrder.down_payment).toFixed(2)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.05)', fontSize: '1rem' }}>
                      <span style={{ fontWeight: 600 }}>Pendiente:</span>
                      <span style={{ fontWeight: 700, color: (Number(selectedOrder.price) + Number(selectedOrder.core_fee) - Number(selectedOrder.down_payment)) > 0 ? '#ef4444' : '#10b981' }}>
                        ${(Number(selectedOrder.price) + Number(selectedOrder.core_fee) - Number(selectedOrder.down_payment)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="glass-card" style={{ padding: '1.25rem', background: 'rgba(255,255,255,0.02)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', color: '#ffcc00' }}>
                    <User size={18}/>
                    <span style={{ fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Perfil del Cliente</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
                    <div style={{
                      width: '48px', height: '48px', borderRadius: '12px', background: 'var(--gradient-primary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem', fontWeight: 700, color: 'white'
                    }}>
                      {selectedOrder.first_name?.[0]}{selectedOrder.last_name?.[0]}
                    </div>
                    <div>
                      <p style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '0.2rem' }}>{selectedOrder.first_name} {selectedOrder.last_name}</p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{
                          fontSize: '0.65rem', padding: '0.1rem 0.4rem', borderRadius: '4px',
                          background: (selectedOrderDetail?.customer_stats?.total_orders > 1) ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.05)',
                          color: (selectedOrderDetail?.customer_stats?.total_orders > 1) ? '#10b981' : 'var(--text-secondary)',
                          border: `1px solid ${(selectedOrderDetail?.customer_stats?.total_orders > 1) ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.1)'}`
                        }}>
                          {selectedOrderDetail?.customer_stats?.total_orders > 1 ? 'CLIENTE RECURRENTE' : 'NUEVO CLIENTE'}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{selectedOrderDetail?.customer_stats?.total_orders} Órdenes</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ padding: '0.75rem', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                    <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Teléfono</p>
                    <p style={{ fontSize: '0.95rem', fontWeight: 600, margin: 0 }}>{selectedOrder.customer_phone || '-'}</p>
                  </div>
                </div>

                <div className="glass-card" style={{ padding: '1.25rem', background: 'rgba(255,255,255,0.02)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', color: '#10b981' }}>
                    <Truck size={18}/>
                    <span style={{ fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Logística y Garantía</span>
                  </div>

                  <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
                    <div style={{ padding: '0.75rem', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                      {selectedOrder.shipping_toggle ? <Truck size={24} color="#10b981" /> : <Store size={24} color="#8b5cf6" />}
                    </div>
                    <div>
                      <p style={{ fontWeight: 600, fontSize: '0.9rem' }}>{selectedOrder.shipping_toggle ? 'Envío a Domicilio' : 'Retiro en Local'}</p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                        {selectedOrder.shipping_toggle ? selectedOrder.shipping_address : 'Punto de Venta Principal'}
                      </p>
                    </div>
                  </div>

                  <div style={{ padding: '0.75rem', borderRadius: '8px', background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.1)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Protección:</span>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{selectedOrder.warranty_days} Días</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Información del Vehículo / Producto */}
              <div className="glass-card" style={{ padding: isMobile ? '1rem' : '1rem 1.5rem', marginBottom: '1.5rem', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '1rem' : '1.5rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Vehículo</span>
                      <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>{selectedOrder.brand} {selectedOrder.model} {selectedOrder.year}</span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        Sub-modelo: {selectedOrder.sub_model || '-'}
                      </span>
                    </div>
                    <div style={{ width: '1px', height: '24px', background: 'rgba(255,255,255,0.1)' }} />
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Pieza / Tipo</span>
                      <span style={{ fontWeight: 600 }}>{selectedOrder.product_type}</span>
                      {selectedOrder.product_type === 'Transmission' && (
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          AT/MT: {parseTransmissionSpecs(selectedOrder.product_specs).transmission_type || '-'}
                        </span>
                      )}
                    </div>
                    <div style={{ width: '1px', height: '24px', background: 'rgba(255,255,255,0.1)' }} />
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>VIN</span>
                      <span style={{ fontWeight: 600, fontFamily: 'monospace' }}>{selectedOrder.vin_nr}</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block' }}>Stock #</span>
                    <span style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>{selectedOrder.stock_nr || 'N/A'}</span>
                  </div>
                </div>

                <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
                  <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <Filter size={16} /> Descripción de la Orden
                  </div>
                  <p style={{ color: 'var(--text-secondary)', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                    {selectedOrder.description || 'Sin descripción registrada.'}
                  </p>
                </div>

                <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '10px', padding: '0.75rem' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '0.25rem' }}>
                      Creada
                    </span>
                    <span style={{ fontWeight: 600 }}>
                      {selectedOrder.created_at ? new Date(selectedOrder.created_at).toLocaleString('es-ES') : 'N/A'}
                    </span>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '10px', padding: '0.75rem' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '0.25rem' }}>
                      Entregada
                    </span>
                    <span style={{ fontWeight: 600 }}>
                      {selectedOrder.delivered_at ? new Date(selectedOrder.delivered_at).toLocaleString('es-ES') : 'Aún no entregada'}
                    </span>
                  </div>
                </div>

                {user?.role === 'admin' && (
                  <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
                    <button
                      type="button"
                      onClick={() => setDetailAccordion((prev) => (prev === 'dates' ? null : 'dates'))}
                      className="section-title"
                      style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: detailAccordion === 'dates' ? '0.85rem' : 0, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                      aria-expanded={detailAccordion === 'dates'}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Clock size={16} /> Edición rápida de fechas (Admin)
                      </span>
                      <ChevronRight size={16} style={{ transform: detailAccordion === 'dates' ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }} />
                    </button>

                    {detailAccordion === 'dates' && (
                      <>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                          <div>
                            <label className="label">Fecha de creación</label>
                            <input
                              type="datetime-local"
                              className="input-field"
                              value={quickDates.created_at}
                              onChange={(e) => setQuickDates(prev => ({ ...prev, created_at: e.target.value }))}
                            />
                          </div>
                          <div>
                            <label className="label">Fecha de entrega</label>
                            <input
                              type="datetime-local"
                              className="input-field"
                              value={quickDates.delivered_at}
                              onChange={(e) => setQuickDates(prev => ({ ...prev, delivered_at: e.target.value }))}
                            />
                          </div>
                        </div>
                        <div className="actions-row" style={{ marginTop: '0.75rem', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={handleSaveQuickDates}
                            disabled={savingQuickDates}
                          >
                            {savingQuickDates ? 'Guardando...' : 'Guardar Fechas'}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {(() => {
                const canNotify = canRegisterCustomerNotification(selectedOrder.status);
                return (
                <div className="glass-card" style={{ padding: '1rem 1.5rem', marginBottom: '1.5rem', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <button
                    type="button"
                    onClick={() => setDetailAccordion((prev) => (prev === 'notify' ? null : 'notify'))}
                    className="section-title"
                    style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: detailAccordion === 'notify' ? '0.9rem' : 0, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                    aria-expanded={detailAccordion === 'notify'}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Phone size={16} /> Notificación al Cliente
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem' }}>
                      {canNotify ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', padding: '0.25rem 0.5rem', borderRadius: '999px', background: 'rgba(16,185,129,0.12)', color: '#86efac', fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                          Habilitado
                        </span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', padding: '0.25rem 0.5rem', borderRadius: '999px', background: 'rgba(255,204,0,0.12)', color: 'var(--warning)', fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                          Pendiente
                        </span>
                      )}
                      <ChevronRight size={16} style={{ transform: detailAccordion === 'notify' ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }} />
                    </span>
                  </button>

                  {detailAccordion === 'notify' && (
                    <>
                      {(() => {
                        const notifications = selectedOrderDetail?.customer_notifications || [];
                        const latestContact = notifications[0];
                        const latestDate = latestContact?.created_at ? new Date(latestContact.created_at) : null;
                        const msPerDay = 1000 * 60 * 60 * 24;
                        const daysSinceContact = latestDate ? Math.floor((Date.now() - latestDate.getTime()) / msPerDay) : null;
                        const upcomingAction = notifications.find((n: any) => {
                          if (!n.next_action_at) return false;
                          const d = new Date(n.next_action_at);
                          return !Number.isNaN(d.getTime()) && d.getTime() >= Date.now();
                        });

                        return (
                          <>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginBottom: '0.9rem' }}>
                              <span style={{ padding: '0.3rem 0.55rem', borderRadius: '999px', border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                Contactos: {notifications.length}
                              </span>
                              <span style={{ padding: '0.3rem 0.55rem', borderRadius: '999px', border: '1px solid rgba(14,165,233,0.45)', background: 'rgba(14,165,233,0.15)', fontSize: '0.72rem', color: '#7dd3fc' }}>
                                Último contacto: {latestDate ? latestDate.toLocaleString('es-ES') : 'Sin registro'}
                              </span>
                              <span style={{ padding: '0.3rem 0.55rem', borderRadius: '999px', border: '1px solid rgba(245,158,11,0.45)', background: 'rgba(245,158,11,0.15)', fontSize: '0.72rem', color: '#fcd34d' }}>
                                Días sin contacto: {daysSinceContact === null ? '-' : daysSinceContact}
                              </span>
                              <span style={{ padding: '0.3rem 0.55rem', borderRadius: '999px', border: '1px solid rgba(16,185,129,0.45)', background: 'rgba(16,185,129,0.12)', fontSize: '0.72rem', color: '#86efac' }}>
                                Próxima gestión: {upcomingAction?.next_action_at ? new Date(upcomingAction.next_action_at).toLocaleString('es-ES') : 'No definida'}
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                              <div style={{ minWidth: 0, flex: '1 1 360px' }}>
                                {canNotify ? (
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.3rem 0.55rem', borderRadius: '999px', background: 'rgba(16,185,129,0.12)', color: '#86efac', fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                                    Seguimiento habilitado
                                  </div>
                                ) : (
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.3rem 0.55rem', borderRadius: '999px', background: 'rgba(255,204,0,0.12)', color: 'var(--warning)', fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                                    Recomendado: listo para despacho/retiro
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                className="btn btn-primary"
                                disabled={savingNotify}
                                onClick={handleSaveCustomerNotification}
                                style={{ minWidth: '210px', marginLeft: 'auto' }}
                              >
                                {savingNotify ? 'Guardando...' : 'Guardar Seguimiento'}
                              </button>
                            </div>

                            <div className="form-grid-2" style={{ gap: '0.8rem' }}>
                              <div>
                                <label className="label">Canal de contacto</label>
                                <select
                                  className="input-field"
                                  value={notifyForm.contact_channel}
                                  onChange={(e) => setNotifyForm(prev => ({ ...prev, contact_channel: e.target.value }))}
                                >
                                  {NOTIFY_CHANNELS.map((channel) => (
                                    <option key={channel} value={channel}>{channel}</option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="label">Motivo de contacto</label>
                                <select
                                  className="input-field"
                                  value={notifyForm.contact_reason}
                                  onChange={(e) => {
                                    const reason = e.target.value;
                                    setNotifyForm(prev => ({
                                      ...prev,
                                      contact_reason: reason,
                                      message: prev.message.trim() ? prev.message : buildNotifyTemplate(reason)
                                    }));
                                  }}
                                >
                                  {NOTIFY_REASONS.map((reason) => (
                                    <option key={reason} value={reason}>{reason}</option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="form-grid-2" style={{ gap: '0.8rem', marginTop: '0.8rem' }}>
                              <div>
                                <label className="label">Mensaje comunicado al cliente</label>
                                <textarea
                                  className="input-field"
                                  rows={2}
                                  placeholder="Ej: Su orden está lista para retiro hoy de 2:00 PM a 6:00 PM."
                                  value={notifyForm.message}
                                  onChange={(e) => setNotifyForm(prev => ({ ...prev, message: e.target.value }))}
                                />
                              </div>
                              <div>
                                <label className="label">Respuesta del cliente</label>
                                <textarea
                                  className="input-field"
                                  rows={2}
                                  placeholder="Ej: Confirmó que pasará mañana por la tarde."
                                  value={notifyForm.customer_response}
                                  onChange={(e) => setNotifyForm(prev => ({ ...prev, customer_response: e.target.value }))}
                                />
                              </div>
                            </div>

                            <div className="form-grid-2" style={{ gap: '0.8rem', marginTop: '0.8rem' }}>
                              <div>
                                <label className="label">Resultado de la gestión</label>
                                <select
                                  className="input-field"
                                  value={notifyForm.contact_result}
                                  onChange={(e) => setNotifyForm(prev => ({ ...prev, contact_result: e.target.value }))}
                                >
                                  <option value="">Seleccione resultado</option>
                                  {NOTIFY_RESULTS.map((result) => (
                                    <option key={result} value={result}>{result}</option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="label">Próxima acción (fecha/hora)</label>
                                <input
                                  type="datetime-local"
                                  className="input-field"
                                  value={notifyForm.next_action_at}
                                  onChange={(e) => setNotifyForm(prev => ({ ...prev, next_action_at: e.target.value }))}
                                />
                              </div>
                            </div>

                            <div style={{ marginTop: '0.8rem' }}>
                              <label className="label">Próxima acción (detalle)</label>
                              <textarea
                                className="input-field"
                                rows={2}
                                placeholder="Ej: Devolver llamada para confirmar hora exacta de retiro."
                                value={notifyForm.next_action}
                                onChange={(e) => setNotifyForm(prev => ({ ...prev, next_action: e.target.value }))}
                              />
                            </div>

                            {notifications.length > 0 && (
                              <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.9rem' }}>
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                  Bitácora de seguimiento
                                </p>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                  {notifications.slice(0, 8).map((n: any) => {
                                    const nextActionDate = n.next_action_at ? new Date(n.next_action_at) : null;
                                    const isOverdue = !!nextActionDate && nextActionDate.getTime() < Date.now();

                                    return (
                                      <div key={n.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '10px', padding: '0.7rem' }}>
                                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                                          <span style={{ fontSize: '0.68rem', borderRadius: '999px', padding: '0.15rem 0.5rem', background: 'rgba(14,165,233,0.18)', color: '#7dd3fc', border: '1px solid rgba(14,165,233,0.4)' }}>
                                            {n.contact_channel || 'Canal no registrado'}
                                          </span>
                                          <span style={{ fontSize: '0.68rem', borderRadius: '999px', padding: '0.15rem 0.5rem', background: 'rgba(245,158,11,0.16)', color: '#fcd34d', border: '1px solid rgba(245,158,11,0.35)' }}>
                                            {n.contact_reason || 'Motivo no registrado'}
                                          </span>
                                          <span style={{ fontSize: '0.68rem', borderRadius: '999px', padding: '0.15rem 0.5rem', background: 'rgba(16,185,129,0.16)', color: '#86efac', border: '1px solid rgba(16,185,129,0.35)' }}>
                                            {n.contact_result || 'Resultado no registrado'}
                                          </span>
                                        </div>

                                        <p style={{ fontSize: '0.82rem', marginBottom: '0.25rem' }}><strong>Mensaje:</strong> {n.message}</p>
                                        <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                                          <strong>Respuesta:</strong> {n.customer_response || 'Sin respuesta registrada'}
                                        </p>

                                        {(n.next_action || n.next_action_at) && (
                                          <div style={{ marginBottom: '0.35rem', padding: '0.45rem', borderRadius: '8px', background: isOverdue ? 'rgba(239,68,68,0.14)' : 'rgba(255,255,255,0.03)', border: isOverdue ? '1px solid rgba(239,68,68,0.35)' : '1px solid rgba(255,255,255,0.08)' }}>
                                            <p style={{ margin: 0, fontSize: '0.76rem' }}>
                                              <strong>Próxima acción:</strong> {n.next_action || 'Sin detalle'}
                                            </p>
                                            <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.72rem', color: isOverdue ? '#fca5a5' : 'var(--text-secondary)' }}>
                                              {n.next_action_at ? new Date(n.next_action_at).toLocaleString('es-ES') : 'Sin fecha'}
                                            </p>
                                          </div>
                                        )}

                                        <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                          {n.user_name || 'Sistema'} - {n.created_at ? new Date(n.created_at).toLocaleString('es-ES') : 'Sin fecha'}
                                        </p>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </>
                  )}
                </div>
                );
              })()}
              {/* Timeline de Estados */}
              <div className="glass-card" style={{ padding: '1rem 1.5rem', marginTop: '1.5rem', marginBottom: '1.5rem', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                <button
                  type="button"
                  onClick={() => setDetailAccordion((prev) => (prev === 'history' ? null : 'history'))}
                  className="section-title"
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: detailAccordion === 'history' ? '1rem' : 0, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                  aria-expanded={detailAccordion === 'history'}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Clock size={18}/> 
                    <span>Historial Operativo</span>
                  </span>
                  <ChevronRight size={16} style={{ transform: detailAccordion === 'history' ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }} />
                </button>

                {detailAccordion === 'history' && (() => {
                  const rawHistory = selectedOrderDetail?.history || [];
                  const fallbackHistory = rawHistory.length > 0 ? [] : [
                    {
                      id: `created-${selectedOrder?.id || 'order'}`,
                      status: 'Creada',
                      description: 'Orden registrada en el sistema.',
                      created_at: selectedOrder?.created_at,
                      user_name: 'Sistema'
                    },
                    {
                      id: `status-${selectedOrder?.id || 'order'}`,
                      status: selectedOrder?.status || 'Sin estado',
                      description: 'Estado operativo actual de la orden.',
                      created_at: selectedOrder?.delivered_at || selectedOrder?.created_at,
                      user_name: selectedOrder?.assigned_user_name || 'Sistema'
                    }
                  ];

                  const historyEntries = [...(rawHistory.length > 0 ? rawHistory : fallbackHistory)]
                    .filter((h: any) => h && h.created_at)
                    .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

                  if (historyEntries.length === 0) {
                    return (
                      <div className="glass-card" style={{ padding: '1rem 1.1rem', border: '1px dashed rgba(148,163,184,0.35)', background: 'rgba(255,255,255,0.02)' }}>
                        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                          No hay eventos operativos registrados para esta orden.
                        </p>
                      </div>
                    );
                  }

                  const latest = historyEntries[0];

                  return (
                    <>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginBottom: '1rem' }}>
                        <span style={{ padding: '0.25rem 0.55rem', borderRadius: '999px', border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                          {historyEntries.length} evento(s)
                        </span>
                        <span style={{ padding: '0.25rem 0.55rem', borderRadius: '999px', border: `1px solid ${getStatusColor(latest.status)}66`, background: `${getStatusColor(latest.status)}22`, fontSize: '0.72rem', color: getStatusColor(latest.status), fontWeight: 600 }}>
                          Último estado: {latest.status || 'Sin estado'}
                        </span>
                      </div>

                      <div style={{ position: 'relative', paddingLeft: '2.2rem' }}>
                        <div style={{ position: 'absolute', left: '9px', top: 0, bottom: 0, width: '2px', background: 'rgba(255,255,255,0.08)' }} />

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                          {historyEntries.map((h: any, i: number) => {
                            const eventDate = new Date(h.created_at);
                            const statusColor = getStatusColor(h.status);
                            return (
                              <div key={h.id || `${h.status}-${h.created_at}-${i}`} style={{ position: 'relative' }}>
                                <div
                                  style={{
                                    position: 'absolute',
                                    left: '-27px',
                                    top: '9px',
                                    width: '14px',
                                    height: '14px',
                                    borderRadius: '50%',
                                    background: i === 0 ? statusColor : 'rgba(255,255,255,0.28)',
                                    border: i === 0 ? `2px solid ${statusColor}` : '2px solid rgba(255,255,255,0.45)',
                                    boxShadow: i === 0 ? `0 0 14px ${statusColor}66` : 'none'
                                  }}
                                />

                                <div style={{ border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '0.75rem 0.85rem', background: i === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.8rem' }}>
                                    <div>
                                      <p style={{ margin: 0, fontWeight: 700, fontSize: '0.88rem', color: i === 0 ? 'var(--text-main)' : 'var(--text-secondary)' }}>
                                        {h.status || 'Sin estado'}
                                      </p>
                                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                                        {h.description || 'Sin descripción de evento'}
                                      </p>
                                    </div>
                                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                                      {eventDate.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}
                                      {' '}
                                      {eventDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                  </div>

                                  <p style={{ margin: '0.45rem 0 0 0', fontSize: '0.68rem', color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                    Registrado por: {h.user_name || 'Sistema'}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>

              
              {/* Bloque Comentarios/Reclamo */}
              {selectedOrder.claim_reason && (
                <div style={{ marginTop: '1.5rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '12px', padding: '1rem' }}>
                  <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: '#ef4444' }}>
                    <Shield size={18} /> Detalles / Reporte de Reclamo
                  </div>
                  <p style={{ color: 'var(--text-primary)', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                    {selectedOrder.claim_reason}
                  </p>
                </div>
              )}


              {(() => {
                const hasDownPayment = orderInvoices.some(i => i.type === 'Down Payment');
                const hasFinal = orderInvoices.some(i => i.type === 'Final');
                const isAlreadyIssued = (selectedOrder.status === 'Pagado' && hasDownPayment) || 
                                       (selectedOrder.status === 'Entregado' && hasFinal);

                return (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginTop: '2rem' }}>
                    <div style={{ position: 'relative', width: '100%' }}>
                      <button 
                        className="btn btn-primary" 
                        disabled={isAlreadyIssued || fetchingInvoices}
                        onClick={() => handlePrint(selectedOrder.id, 'invoice')} 
                        style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '0.5rem', background: isAlreadyIssued ? 'rgba(255,255,255,0.05)' : undefined, color: isAlreadyIssued ? 'var(--text-secondary)' : undefined }}
                      >
                        <Printer size={18} /> {isAlreadyIssued ? 'Factura Emitida' : 'Factura'}
                      </button>
                      {isAlreadyIssued && (
                        <p style={{ position: 'absolute', top: '100%', left: 0, right: 0, textAlign: 'center', fontSize: '10px', color: 'var(--warning)', marginTop: '4px', fontWeight: 600 }}>
                          Descargue desde el Historial
                        </p>
                      )}
                    </div>
                    <button className="btn btn-secondary" onClick={() => handlePrint(selectedOrder.id, 'label')} style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
                      <Printer size={18} /> Etiqueta
                    </button>
                    {selectedOrder.status !== 'Archivado' && (
                      <button className="btn btn-secondary" onClick={() => handleArchive(selectedOrder.id)} style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', color: '#ffcc00' }}>
                        <Archive size={18} /> Archivar
                      </button>
                    )}
                  </div>
                );
              })()}
            </motion.div>
            </motion.div>
          </>
        , document.body)}

      <Modal 
        isOpen={showModal} 
        onClose={() => { setShowModal(false); setEditingOrder(null); setFormStep(1); }} 
        title={editingOrder ? `Editar Orden ${editingOrder.order_code}` : `Nueva Orden - Paso ${formStep} de 3`} 
        maxWidth="850px"
      >
        <div className="wizard-experience">
          {/* Progress Tracker (Clickable Tabs) */}
          {!editingOrder && (
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '2.5rem' }}>
              {[1, 2, 3].map(s => (
                <button 
                  key={s} 
                  type="button"
                  onClick={() => setFormStep(s)}
                  style={{ 
                    flex: 1, background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer',
                    opacity: formStep === s ? 1 : 0.6,
                    transition: 'all 0.3s'
                  }}
                >
                  <div style={{ 
                    height: '4px', borderRadius: '10px',
                    background: formStep >= s ? 'var(--gradient-primary)' : 'rgba(255,255,255,0.05)',
                    marginBottom: '0.5rem'
                  }} />
                  <span style={{ fontSize: '0.65rem', color: formStep >= s ? 'var(--accent-primary)' : 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase' }}>
                    {s === 1 ? '1. Vehículo' : s === 2 ? '2. Cliente' : '3. Finanzas'}
                  </span>
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <AnimatePresence mode="wait">
              {formStep === 1 && (
                <motion.div 
                  key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}
                >
                  <div style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(255, 204, 0, 0.1)', color: '#ffcc00' }}><Package size={20}/></div>
                    <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Detalles del Vehículo / Producto</h3>
                  </div>

                  <div style={{ gridColumn: 'span 2' }}>
                    <label className="label">Búsqueda VIN (Auto-decodificar)</label>
                    <div style={{ position: 'relative' }}>
                      <input className="input-field" placeholder="Ingresa el VIN de 17 dígitos..." value={formData.vin_nr} onChange={e => setFormData({...formData, vin_nr: e.target.value.toUpperCase()})} style={{ paddingRight: '100px' }} />
                      <button type="button" onClick={handleDecodeVIN} disabled={decoding || formData.vin_nr.length < 8} style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'var(--gradient-primary)', border: 'none', borderRadius: '6px', color: 'white', padding: '4px 12px', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', opacity: decoding || formData.vin_nr.length < 8 ? 0.5 : 1 }}>
                        {decoding ? '...' : <Zap size={12} />} Decode
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="label">Año</label>
                    <select className="input-field" required value={formData.year} onChange={e => handleYearChange(e.target.value)}>
                      <option value="">Seleccionar año...</option>
                      {Array.from({ length: new Date().getFullYear() - 1989 + 1 }, (_, i) => new Date().getFullYear() + 1 - i).map(year => <option key={year} value={year}>{year}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Marca</label>
                    <select className="input-field" required disabled={!formData.year || parseInt(formData.year) < 1900} value={formData.brand} onChange={e => handleBrandChange(e.target.value)}>
                      <option value="">{loadingMakes ? 'Cargando marcas...' : 'Seleccionar marca...'}</option>
                      {makes.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Modelo</label>
                    <select className="input-field" required disabled={!formData.brand || loadingModels} value={formData.model} onChange={e => setFormData({...formData, model: e.target.value})}>
                      <option value="">{loadingModels ? 'Cargando modelos...' : 'Seleccionar modelo...'}</option>
                      {models.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Sub-modelo (manual)</label>
                    <input
                      className="input-field"
                      placeholder="Ej: 1500, Sport, Limited..."
                      value={formData.sub_model}
                      onChange={e => setFormData({ ...formData, sub_model: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Stock #</label>
                    <input className="input-field" placeholder="Legacy Stock NR" value={formData.stock_nr} onChange={e => setFormData({...formData, stock_nr: e.target.value})} />
                  </div>

                  <div style={{ gridColumn: 'span 2' }}>
                    <label className="label">Descripcion</label>
                    <textarea
                      className="input-field"
                      rows={3}
                      placeholder="Ej: Transmision con bajo millaje, incluye convertidor..."
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>

                  <div style={{ gridColumn: formData.product_type === 'Engine' || formData.product_type === 'Transmission' ? 'span 1' : 'span 2' }}>
                    <label className="label">Tipo de Producto</label>
                    <select className="input-field" required value={formData.product_type} onChange={e => setFormData({...formData, product_type: e.target.value, product_specs: '', transmission_type: ''})}>
                      <option value="">Seleccionar Tipo...</option>
                      <option value="Engine">Engine</option>
                      <option value="Transmission">Transmission</option>
                      <option value="Transfer Case">Transfer Case</option>
                      <option value="Differential">Differential</option>
                    </select>
                  </div>

                  {formData.product_type === 'Engine' && (
                    <div style={{ gridColumn: 'span 1' }}>
                      <label className="label">Litraje (Engine Size)</label>
                      <input className="input-field" placeholder="Ej: 2.4L, 5.0L..." required value={formData.product_specs} onChange={e => setFormData({...formData, product_specs: e.target.value})} />
                    </div>
                  )}

                  {formData.product_type === 'Transmission' && (
                    <div style={{ gridColumn: 'span 1' }}>
                      <label className="label">Tipo de Transmisión</label>
                      <select className="input-field" required value={formData.transmission_type} onChange={e => setFormData({...formData, transmission_type: e.target.value})}>
                        <option value="">Seleccionar tipo...</option>
                        <option value="AT">AT (Automática)</option>
                        <option value="MT">MT (Manual)</option>
                      </select>

                      <label className="label">Tracción (Drivetrain)</label>
                      <select className="input-field" required value={formData.product_specs} onChange={e => setFormData({...formData, product_specs: e.target.value})}>
                        <option value="">Seleccionar Tracción...</option>
                        <option value="FWD">FWD (Delantera)</option>
                        <option value="RWD">RWD (Trasera)</option>
                        <option value="AWD">AWD (Integral)</option>
                        <option value="4x4">4x4</option>
                      </select>
                    </div>
                  )}

                  <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                    <button type="button" className="btn btn-primary" onClick={() => setFormStep(2)} style={{ padding: '0.75rem 2rem' }}>
                      Continuar a Cliente <ChevronRight size={18} />
                    </button>
                  </div>
                </motion.div>
              )}

              {formStep === 2 && (
                <motion.div 
                  key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(51, 102, 255, 0.1)', color: 'var(--accent-primary)' }}><User size={20}/></div>
                    <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Identificación del Cliente</h3>
                  </div>

                  {!showNewCustomer ? (
                    <div className="glass-card" style={{ padding: '1.5rem', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <label className="label">Buscar en Base de Datos</label>
                      <div style={{ display: 'flex', gap: '0.75rem' }}>
                        <div style={{ flex: 1, position: 'relative' }}>
                          <Search style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} size={18} />
                          <input 
                            className="input-field" style={{ paddingLeft: '2.75rem' }}
                            placeholder="Nombre, teléfono o email..." 
                            value={customerSearch}
                            onChange={e => { setCustomerSearch(e.target.value); setShowCustomerDropdown(true); if (formData.customer_id) setFormData({...formData, customer_id: ''}); }}
                          />
                          {showCustomerDropdown && customerSearch && (
                            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-dark)', border: '1px solid var(--glass-border)', zIndex: 100, maxHeight: '250px', overflowY: 'auto', borderRadius: '12px', marginTop: '0.5rem', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
                              {customers.filter(c => `${c.first_name} ${c.last_name} ${c.phone}`.toLowerCase().includes(customerSearch.trim().toLowerCase())).map(c => (
                                <div 
                                  key={c.id} 
                                  style={{ padding: '1rem', cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.05)', background: formData.customer_id === c.id.toString() ? 'rgba(51, 102, 255, 0.1)' : 'transparent' }}
                                  onClick={() => { setFormData({...formData, customer_id: c.id.toString()}); setCustomerSearch(`${c.first_name} ${c.last_name}`); setShowCustomerDropdown(false); }}
                                >
                                  <p style={{ fontWeight: 600, margin: 0 }}>{c.first_name} {c.last_name}</p>
                                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>{c.phone} • {c.email || 'Sin email'}</p>
                                </div>
                              ))}
                              <div style={{ padding: '1rem', textAlign: 'center', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ width: '100%', fontSize: '0.8rem' }}
                                  onClick={() => {
                                    setNewCustomerData({ first_name: '', last_name: '', phone: '', email: '' });
                                    setShowNewCustomer(true);
                                  }}
                                >
                                  + Crear "{customerSearch}" como nuevo cliente
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            setNewCustomerData({ first_name: '', last_name: '', phone: '', email: '' });
                            setShowNewCustomer(true);
                          }}
                        ><Plus size={20}/></button>
                      </div>
                      {formData.customer_id && (
                        <div style={{ marginTop: '1.5rem', padding: '1rem', borderRadius: '12px', background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.1)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <CheckCircle size={20} color="#10b981"/>
                          <div>
                            <p style={{ margin: 0, fontWeight: 600, color: '#10b981' }}>Cliente Vinculado</p>
                            <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.8 }}>Listo para proceder con el cierre financiero.</p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card" style={{ padding: '1.5rem', background: 'rgba(51, 102, 255, 0.05)' }}>
                      <h4 style={{ margin: '0 0 1rem 0' }}>Nuevo Perfil de Cliente</h4>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <input className="input-field" placeholder="Nombre *" value={newCustomerData.first_name} onChange={e => setNewCustomerData({...newCustomerData, first_name: e.target.value})} />
                        <input className="input-field" placeholder="Apellido *" value={newCustomerData.last_name} onChange={e => setNewCustomerData({...newCustomerData, last_name: e.target.value})} />
                        <input className="input-field" placeholder="Teléfono *" value={newCustomerData.phone} onChange={e => setNewCustomerData({...newCustomerData, phone: e.target.value})} />
                        <input className="input-field" placeholder="Email (Opcional)" value={newCustomerData.email} onChange={e => setNewCustomerData({...newCustomerData, email: e.target.value})} />
                        <div style={{ gridColumn: 'span 2', display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={handleCreateCustomer} disabled={creatingCustomer}>{creatingCustomer ? 'Creando...' : 'Guardar y Continuar'}</button>
                          <button type="button" className="btn btn-secondary" onClick={() => setShowNewCustomer(false)}>Cancelar</button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem' }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setFormStep(1)}>Atrás</button>
                    <button type="button" className="btn btn-primary" disabled={!formData.customer_id} onClick={() => setFormStep(3)} style={{ padding: '0.75rem 2rem' }}>
                      Continuar a Finanzas <ChevronRight size={18} />
                    </button>
                  </div>
                </motion.div>
              )}

              {formStep === 3 && (
                <motion.div 
                  key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '2rem' }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                      <div style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}><DollarSign size={20}/></div>
                      <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Cierre y Entrega</h3>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                      <div>
                        <label className="label">Precio Pieza</label>
                        <input className="input-field" type="number" required value={formData.price} onChange={e => handlePriceChange(e.target.value)} />
                      </div>
                      <div>
                        <label className="label">Abono Inicial</label>
                        <input className="input-field" type="number" value={formData.down_payment} onChange={e => setFormData({...formData, down_payment: e.target.value})} />
                      </div>
                      <div style={{ gridColumn: 'span 2' }}>
                        <label className="label">Core Fee</label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <select className="input-field" style={{ flex: 1 }} value={coreFeeType} onChange={e => { setCoreFeeType(e.target.value); if(e.target.value === 'No') setFormData({...formData, core_fee: '0'}); else if(e.target.value === '150') setFormData({...formData, core_fee: '150'}); }}>
                            <option value="No">No ($0)</option>
                            <option value="150">Fijo ($150)</option>
                            <option value="Custom">Monto personalizado</option>
                          </select>
                          {coreFeeType === 'Custom' && <input className="input-field" type="number" placeholder="Monto $" style={{ flex: 1 }} value={formData.core_fee} onChange={e => setFormData({...formData, core_fee: e.target.value})} />}
                        </div>
                      </div>
                      <div style={{ gridColumn: 'span 2' }}>
                        <label className="label">Logística de Entrega</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
                          <input type="checkbox" id="shipping_wizard" checked={formData.shipping_toggle} onChange={e => setFormData({...formData, shipping_toggle: e.target.checked})} style={{ width: '20px', height: '20px' }} />
                          <label htmlFor="shipping_wizard" style={{ fontWeight: 600, cursor: 'pointer' }}>¿Requiere Envío a Domicilio?</label>
                        </div>
                      </div>
                      {formData.shipping_toggle && (
                        <div style={{ gridColumn: 'span 2' }}>
                          <label className="label">Dirección Completa</label>
                          <textarea className="input-field" placeholder="Ej: 123 Main St, Miami FL..." rows={2} required={formData.shipping_toggle} value={formData.shipping_address} onChange={e => setFormData({...formData, shipping_address: e.target.value})} />
                        </div>
                      )}

                      {user?.role === 'admin' && (
                        <>
                          <div>
                            <label className="label">Fecha de Creación</label>
                            <input
                              type="datetime-local"
                              className="input-field"
                              value={formData.created_at || ''}
                              onChange={e => setFormData({ ...formData, created_at: e.target.value })}
                            />
                          </div>
                          <div>
                            <label className="label">Fecha de Entrega</label>
                            <input
                              type="datetime-local"
                              className="input-field"
                              value={formData.delivered_at || ''}
                              onChange={e => setFormData({ ...formData, delivered_at: e.target.value })}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Summary Card Side */}
                  <div style={{ background: 'var(--gradient-primary)', borderRadius: '20px', padding: '1.75rem', color: 'white', display: 'flex', flexDirection: 'column', height: 'fit-content', boxShadow: '0 20px 40px rgba(51, 102, 255, 0.3)' }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', fontSize: '1.1rem' }}><Archive size={20}/> Resumen del Trato</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', opacity: 0.9 }}><span>Subtotal:</span><span style={{ fontWeight: 700 }}>${formData.price || 0}</span></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', opacity: 0.9 }}><span>Core Fee:</span><span style={{ fontWeight: 700 }}>+${formData.core_fee || 0}</span></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.2)', paddingBottom: '1.25rem' }}><span>Abono:</span><span style={{ fontWeight: 700 }}>-${formData.down_payment || 0}</span></div>
                      <div style={{ textAlign: 'right', marginTop: '0.5rem' }}>
                        <p style={{ fontSize: '0.75rem', opacity: 0.8, marginBottom: '0.25rem', textTransform: 'uppercase' }}>Balance Final</p>
                        <p style={{ fontSize: '2.25rem', fontWeight: 900, margin: 0 }}>${(Number(formData.price || 0) + Number(formData.core_fee || 0) - Number(formData.down_payment || 0)).toFixed(2)}</p>
                      </div>
                    </div>
                    <button 
                      type="submit" 
                      className="btn" 
                      style={{ 
                        background: 'white', 
                        color: '#3366ff', 
                        border: 'none', 
                        width: '100%', 
                        marginTop: '2rem', 
                        height: '54px', 
                        fontSize: '1.1rem', 
                        fontWeight: 800, 
                        borderRadius: '12px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'scale(1.02)';
                        e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.15)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'scale(1)';
                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
                      }}
                    >
                      {editingOrder ? 'Guardar Cambios' : 'Finalizar y Crear Orden'}
                    </button>
                    <p style={{ fontSize: '0.7rem', textAlign: 'center', marginTop: '1rem', opacity: 0.7 }}>Al confirmar, se notificará al equipo de logística.</p>
                  </div>
                  <div style={{ gridColumn: 'span 2' }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setFormStep(2)}>Atrás</button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </div>
      </Modal>

      <Modal
        isOpen={showQuickViewModal}
        onClose={() => { setShowQuickViewModal(false); setQuickViewOrder(null); }}
        title={quickViewOrder ? `Vista Rapida Compartible - ${quickViewOrder.order_code}` : 'Vista Rapida Compartible'}
        maxWidth="780px"
      >
        {quickViewOrder && (() => {
          const parsedTransmission = quickViewOrder.product_type === 'Transmission'
            ? parseTransmissionSpecs(quickViewOrder.product_specs)
            : { transmission_type: '', drivetrain: '' };
          const transmissionType = quickViewOrder.transmission_type || parsedTransmission.transmission_type || '-';
          const total = Number(quickViewOrder.price || 0) + Number(quickViewOrder.core_fee || 0);
          const pending = total - Number(quickViewOrder.down_payment || 0);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary" onClick={handleCopyQuickView} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Share2 size={15} /> Copiar Resumen
                </button>
                <button type="button" className="btn btn-primary" onClick={handleWhatsAppQuickView} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Phone size={15} /> Compartir por WhatsApp
                </button>
              </div>

              <div className="glass-card" style={{ padding: '1rem', border: '1px solid rgba(255,255,255,0.08)' }}>
                <h3 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '1rem' }}>Detalles del Vehiculo</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                  <p style={{ margin: 0 }}><strong>Unidad:</strong> {quickViewOrder.year || '-'} {quickViewOrder.brand || '-'} {quickViewOrder.model || '-'}</p>
                  <p style={{ margin: 0 }}><strong>Sub-modelo:</strong> {quickViewOrder.sub_model || '-'}</p>
                  <p style={{ margin: 0 }}><strong>Tipo de pieza:</strong> {quickViewOrder.product_type || '-'}</p>
                  <p style={{ margin: 0 }}><strong>AT/MT:</strong> {quickViewOrder.product_type === 'Transmission' ? transmissionType : '-'}</p>
                  <p style={{ margin: 0 }}><strong>VIN:</strong> {quickViewOrder.vin_nr || '-'}</p>
                  <p style={{ margin: 0 }}><strong>Stock #:</strong> {quickViewOrder.stock_nr || '-'}</p>
                  <p style={{ margin: 0, gridColumn: 'span 2' }}><strong>Descripcion:</strong> {quickViewOrder.description || '-'}</p>
                </div>
              </div>

              <div className="glass-card" style={{ padding: '1rem', border: '1px solid rgba(255,255,255,0.08)' }}>
                <h3 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '1rem' }}>Detalles del Cliente</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                  <p style={{ margin: 0 }}><strong>Nombre:</strong> {quickViewOrder.first_name || '-'} {quickViewOrder.last_name || ''}</p>
                  <p style={{ margin: 0 }}><strong>Telefono:</strong> {quickViewOrder.customer_phone || '-'}</p>
                  <p style={{ margin: 0, gridColumn: 'span 2' }}><strong>Email:</strong> {quickViewOrder.customer_email || '-'}</p>
                </div>
              </div>

              <div className="glass-card" style={{ padding: '1rem', border: '1px solid rgba(255,255,255,0.08)' }}>
                <h3 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '1rem' }}>Detalles de Finanzas</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                  <p style={{ margin: 0 }}><strong>Precio pieza:</strong> {formatMoney(quickViewOrder.price)}</p>
                  <p style={{ margin: 0 }}><strong>Core fee:</strong> {formatMoney(quickViewOrder.core_fee)}</p>
                  <p style={{ margin: 0 }}><strong>Total:</strong> {formatMoney(total)}</p>
                  <p style={{ margin: 0 }}><strong>Abono:</strong> {formatMoney(quickViewOrder.down_payment)}</p>
                  <p style={{ margin: 0 }}><strong>Pendiente:</strong> {formatMoney(pending)}</p>
                  <p style={{ margin: 0 }}><strong>Metodo:</strong> {quickViewOrder.payment_method || '-'}</p>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>


      {/* Premium Delete Confirmation Modal */}
      <Modal isOpen={showDeleteModal} onClose={() => !deleting && setShowDeleteModal(false)} title="Confirmar Eliminación" maxWidth="450px">
        <div style={{ textAlign: 'center', padding: '1rem' }}>
          <div style={{ width: '80px', height: '80px', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
            <AlertCircle size={40} />
          </div>
          <h3 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>¿Estás seguro?</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', lineHeight: 1.5 }}>
            Estás a punto de eliminar la orden <strong style={{ color: 'var(--text-main)' }}>{orderToDelete?.order_code}</strong>. 
            Esta acción es irreversible y afectará los registros históricos.
          </p>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowDeleteModal(false)} disabled={deleting}>Cancelar</button>
            <button 
              className="btn" 
              style={{ flex: 1, background: '#ef4444', color: 'white' }} 
              disabled={deleting}
              onClick={async () => {
                if (!orderToDelete) return;
                setDeleting(true);
                try {
                  await api.delete(`/orders/${orderToDelete.id}`);
                  toast.success('Orden eliminada correctamente');
                  setShowDeleteModal(false);
                  fetchOrders();
                } catch (err: any) {
                  const message = err?.response?.data?.message || 'Error al intentar eliminar la orden';
                  toast.error(message);
                } finally {
                  setDeleting(false);
                  setOrderToDelete(null);
                }
              }}
            >
              {deleting ? 'Eliminando...' : 'Eliminar Orden'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Claim Reason Modal */}
      <Modal isOpen={showClaimModal} onClose={() => setShowClaimModal(false)} title="Reportar Reclamo en Orden">
        <form onSubmit={handleSubmitClaim} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label className="label">Escriba el detalle del reclamo o problema asociado a esta orden:</label>
            <textarea 
              className="input-field" 
              rows={4} 
              autoFocus
              required
              placeholder="Ej: Cliente informa que la pieza llegó quebrada en el envío..."
              value={claimDetails} 
              onChange={e => setClaimDetails(e.target.value)} 
            />
          </div>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { setShowClaimModal(false); setClaimDetails(''); }}>Cancelar</button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1, background: '#ef4444', color: 'white', border: 'none' }}>Registrar Reclamo</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default OrdersPage;
