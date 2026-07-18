import puppeteer, { PDFOptions } from 'puppeteer';

type InvoiceMode = 'standard' | 'downpayment' | 'final';

export const generateOrderPDF = async (order: any, type: 'label' | 'invoice', invoiceMode: InvoiceMode = 'standard') => {
  const browser = await puppeteer.launch({ 
        headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'] 
  });
  const page = await browser.newPage();

    const content = type === 'label' ? getLabelTemplate(order) : getInvoiceTemplate(order, invoiceMode);
  
  await page.setContent(content);
  
  const options: PDFOptions = type === 'label' 
    ? { width: '4in', height: '6in', printBackground: true }
    : { format: 'A4', printBackground: true };

  const pdf = await page.pdf(options);
  await browser.close();
  return pdf;
};

export const generateInvoicePDF = async (order: any, invoiceMode: InvoiceMode) => {
    return generateOrderPDF(order, 'invoice', invoiceMode);
};

const getLabelTemplate = (order: any) => `
<html>
<head>
    <style>
        body { font-family: 'Arial', sans-serif; padding: 20px; text-align: center; }
        .code { font-size: 24px; font-weight: bold; margin: 10px 0; }
        .vin { font-size: 14px; color: #555; }
        .dest { margin-top: 30px; font-weight: bold; }
        .logo { font-size: 20px; color: #3366ff; margin-bottom: 10px; }
    </style>
</head>
<body>
    <div class="logo">RADAR V2 / RSY</div>
    <hr/>
    <div class="code"># ${order.order_code}</div>
    <div class="vin">VIN: ${order.vin_nr}</div>
    <div class="vehicle">${order.brand} ${order.model} (${order.year})</div>
    <div class="dest">
        PARA: ${order.first_name} ${order.last_name}<br/>
        ${order.address_shipping || 'Recoger en Tienda'}
    </div>
    <div style="margin-top: 40px; font-size: 10px; color: #999;">Generado: ${new Date().toLocaleString()}</div>
</body>
</html>
`;

const formatMoney = (value: any) => {
    const number = Number(value || 0);
    return number.toFixed(2);
};

const formatDate = (value: any) => {
    if (!value) return 'N/A';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
};

const getInvoiceTemplate = (order: any, mode: InvoiceMode) => {
    const price = Number(order.price || 0);
    const coreFee = Number(order.core_fee || 0);
    const downPayment = Number(order.down_payment || 0);
    const subtotal = price + coreFee;
    const total = subtotal;
    const paid = downPayment;
    const balanceDue = mode === 'final' ? 0 : Math.max(0, total - downPayment);
    const invoiceTitle = mode === 'downpayment' ? 'DOWN PAYMENT INVOICE' : mode === 'final' ? 'FINAL INVOICE' : 'INVOICE';
    const invoiceDate = mode === 'final' ? (order.delivered_at || order.updated_at || order.created_at) : (order.created_at || order.updated_at);
    const description = `${order.year || ''} ${order.brand || ''} ${order.model || ''}`.trim() || 'Auto Part';
    const extraDescription = order.description || order.product_type || 'Auto part purchase';
    const warrantyLine = mode === 'final'
        ? `Warranty: ${order.warranty_days || 0} days from delivery date (${formatDate(order.delivered_at)}).`
        : `Warranty period will be defined upon final delivery.`;

    const amountColumn = mode === 'downpayment' ? downPayment : total;

    return `
<html>
<head>
    <style>
                * { box-sizing: border-box; }
                body {
                    font-family: 'Arial', sans-serif;
                    margin: 0;
                    padding: 0;
                    color: #1f2937;
                    background: #f3f4f6;
                }
                .wrap {
                    max-width: 780px;
                    margin: 0 auto;
                    background: white;
                }
                .top {
                    background: #b30000;
                    color: white;
                    padding: 26px 34px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }
                .brand-box {
                    width: 200px;
                    height: 78px;
                    background: white;
                    color: #111827;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-weight: 900;
                    font-size: 23px;
                    text-align: center;
                    line-height: 1;
                    padding: 8px;
                }
                .brand-name {
                    font-weight: 700;
                    letter-spacing: 0.04em;
                    font-size: 20px;
                }
                .heading {
                    text-align: center;
                    padding: 24px 34px 10px;
                }
                .heading h1 {
                    margin: 0;
                    font-size: 50px;
                    letter-spacing: 0.03em;
                    color: #374151;
                }
                .heading p {
                    margin: 6px 0 0;
                    color: #6b7280;
                    font-size: 24px;
                }
                .meta {
                    padding: 8px 34px 20px;
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 16px;
                }
                .meta-title {
                    font-size: 13px;
                    color: #6b7280;
                    text-transform: uppercase;
                    margin-bottom: 4px;
                    letter-spacing: 0.04em;
                }
                .meta-value { font-size: 20px; }
                .meta-right {
                    justify-self: end;
                    text-align: left;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                }
                thead th {
                    background: #b30000;
                    color: white;
                    text-align: left;
                    padding: 12px 14px;
                    font-size: 14px;
                }
                tbody td {
                    padding: 14px;
                    border-bottom: 1px solid #e5e7eb;
                    vertical-align: top;
                    font-size: 15px;
                }
                .desc-main { font-weight: 700; margin-bottom: 4px; }
                .desc-sub { color: #6b7280; font-size: 13px; }
                .number { text-align: right; font-weight: 700; }
                .totals {
                    width: 52%;
                    margin-left: auto;
                    padding: 14px;
                }
                .totals-row {
                    display: flex;
                    justify-content: space-between;
                    margin-bottom: 6px;
                    font-size: 24px;
                }
                .totals-row span:first-child {
                    color: #4b5563;
                    font-weight: 700;
                    text-transform: uppercase;
                }
                .balance {
                    background: #2f2f2f;
                    color: white;
                    padding: 14px;
                    margin-top: 10px;
                    font-size: 33px;
                    font-weight: 800;
                    display: flex;
                    justify-content: space-between;
                }
                .footer {
                    padding: 18px 34px 26px;
                    color: #6b7280;
                    font-size: 12px;
                }
    </style>
</head>
<body>
        <div class="wrap">
            <div class="top">
                <div class="brand-box">RODRIGUEZ<br/>SALVAGE YARD</div>
                <div class="brand-name">RODRIGUEZ SALVAGE YARD</div>
            </div>

            <div class="heading">
                <h1>INVOICE</h1>
                <p>${formatDate(invoiceDate)}</p>
            </div>

            <div class="meta">
                <div>
                    <div class="meta-title">Bill To</div>
                    <div class="meta-value">${order.first_name || ''} ${order.last_name || ''}</div>
                    <div style="color:#6b7280;font-size:18px;">${order.customer_phone || '-'}</div>
                </div>
                <div class="meta-right">
                    <div><span class="meta-title">Number:</span> <span class="meta-value" style="font-size:20px;">${order.order_code || '-'}</span></div>
                    <div><span class="meta-title">Date:</span> <span class="meta-value" style="font-size:20px;">${formatDate(invoiceDate)}</span></div>
                    <div><span class="meta-title">Type:</span> <span class="meta-value" style="font-size:20px;">${invoiceTitle}</span></div>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th style="width:58%;">Description</th>
                        <th style="width:14%;">Quantity</th>
                        <th style="width:14%;">Unit Price</th>
                        <th style="width:14%;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>
                            <div class="desc-main">${description}</div>
                            <div class="desc-sub">${extraDescription}</div>
                            <div class="desc-sub">${warrantyLine}</div>
                        </td>
                        <td class="number">1</td>
                        <td class="number">$${formatMoney(mode === 'downpayment' ? downPayment : total)}</td>
                        <td class="number">$${formatMoney(amountColumn)}</td>
                    </tr>
                </tbody>
            </table>

            <div class="totals">
                <div class="totals-row"><span>Subtotal:</span><span>$${formatMoney(subtotal)}</span></div>
                <div class="totals-row"><span>Total:</span><span>$${formatMoney(total)}</span></div>
                <div class="totals-row"><span>Paid:</span><span>$${formatMoney(paid)}</span></div>
                <div class="balance"><span>Balance Due</span><span>$${formatMoney(balanceDue)}</span></div>
            </div>

            <div class="footer">
                <p>This invoice was generated by the RADAR system. Payment method: ${order.payment_method || 'N/A'}.</p>
            </div>
    </div>
</body>
</html>
`;
};
