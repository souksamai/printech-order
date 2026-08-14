import { Order } from '../types';

// Helper interface for active connections
export interface PrinterConnection {
  type: 'bluetooth' | 'usb';
  deviceName: string;
  write: (data: Uint8Array) => Promise<void>;
  disconnect: () => Promise<void>;
}

/**
 * Standard BLE UUIDs for thermal printers
 */
const BLE_PRINTER_SERVICE_UUID = '0000ffe0-0000-1000-8000-00805f9b34fb';
const BLE_PRINTER_CHARACTERISTIC_UUID = '0000ffe1-0000-1000-8000-00805f9b34fb';

/**
 * Check if browser supports Web Bluetooth
 */
export function isBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && !!(navigator as any).bluetooth;
}

/**
 * Check if browser supports WebUSB
 */
export function isUsbSupported(): boolean {
  return typeof navigator !== 'undefined' && !!(navigator as any).usb;
}

/**
 * Connect to a thermal printer via Bluetooth
 */
export async function connectBluetoothPrinter(): Promise<PrinterConnection> {
  if (!isBluetoothSupported()) {
    throw new Error('ບຣາວເຊີຂອງທ່ານບໍ່ຮອງຮັບ Web Bluetooth. ກະລຸນາເປີດໃນ Chrome ຫຼື Edge.');
  }

  try {
    // Request thermal printer device
    const device = await (navigator as any).bluetooth.requestDevice({
      filters: [
        { namePrefix: 'POS' },
        { namePrefix: 'Printer' },
        { namePrefix: 'Mprint' },
        { namePrefix: 'RP' },
        { namePrefix: 'XP' },
        { services: [BLE_PRINTER_SERVICE_UUID] }
      ],
      optionalServices: [BLE_PRINTER_SERVICE_UUID]
    });

    if (!device.gatt) {
      throw new Error('ບໍ່ສາມາດເຂົ້າເຖິງ GATT profile ຂອງເຄື່ອງພິມໄດ້.');
    }

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(BLE_PRINTER_SERVICE_UUID);
    const characteristic = await service.getCharacteristic(BLE_PRINTER_CHARACTERISTIC_UUID);

    // Function to write binary data in chunks (since BLE standard MTU size is limited)
    const write = async (data: Uint8Array) => {
      const CHUNK_SIZE = 512; // Write in chunks to prevent BLE buffer overflow
      for (let i = 0; i < data.length; i += CHUNK_SIZE) {
        const chunk = data.slice(i, i + CHUNK_SIZE);
        await characteristic.writeValueWithResponse(chunk);
        // Small delay to let the printer process
        await new Promise(resolve => setTimeout(resolve, 30));
      }
    };

    const disconnect = async () => {
      if (device.gatt?.connected) {
        device.gatt.disconnect();
      }
    };

    return {
      type: 'bluetooth',
      deviceName: device.name || 'ເຄື່ອງພິມ Bluetooth',
      write,
      disconnect
    };
  } catch (error: any) {
    console.error('Bluetooth connection error:', error);
    throw new Error(error.message || 'ການເຊື່ອມຕໍ່ຜ່ານ Bluetooth ລົ້ມເຫຼວ.');
  }
}

/**
 * Connect to a thermal printer via USB
 */
export async function connectUsbPrinter(): Promise<PrinterConnection> {
  if (!isUsbSupported()) {
    throw new Error('ບຣາວເຊີຂອງທ່ານບໍ່ຮອງຮັບ WebUSB. ກະລຸນາເປີດໃນ Chrome ຫຼື Edge.');
  }

  try {
    // Request printer device
    const device = await (navigator as any).usb.requestDevice({
      filters: [
        { classCode: 7 } // Class 7 is Printer class in USB standards
      ]
    });

    await device.open();
    
    // Select configuration (usually 1st configuration)
    if (device.configuration === null) {
      await device.selectConfiguration(1);
    }

    // Find first interface of class 7, or fallback to first interface
    let interfaceNumber = 0;
    let endpointOut = 1;

    const interfaces = device.configuration?.interfaces || [];
    let found = false;

    for (const iface of interfaces) {
      const alternates = iface.alternates || [];
      for (const alt of alternates) {
        if (alt.interfaceClass === 7) {
          interfaceNumber = iface.interfaceNumber;
          // Find out endpoint
          const endpoints = alt.endpoints || [];
          for (const ep of endpoints) {
            if (ep.direction === 'out' && ep.type === 'bulk') {
              endpointOut = ep.endpointNumber;
              found = true;
              break;
            }
          }
        }
        if (found) break;
      }
      if (found) break;
    }

    // Fallback if not found standard printer class interface
    if (!found && interfaces.length > 0) {
      interfaceNumber = interfaces[0].interfaceNumber;
      const endpoints = interfaces[0].alternates[0].endpoints || [];
      for (const ep of endpoints) {
        if (ep.direction === 'out') {
          endpointOut = ep.endpointNumber;
          break;
        }
      }
    }

    await device.claimInterface(interfaceNumber);

    const write = async (data: Uint8Array) => {
      const CHUNK_SIZE = 1024; // USB bulk transfer chunks
      for (let i = 0; i < data.length; i += CHUNK_SIZE) {
        const chunk = data.slice(i, i + CHUNK_SIZE);
        await device.transferOut(endpointOut, chunk);
      }
    };

    const disconnect = async () => {
      try {
        await device.releaseInterface(interfaceNumber);
        await device.close();
      } catch (err) {
        console.error('Error during USB disconnect:', err);
      }
    };

    return {
      type: 'usb',
      deviceName: device.productName || 'ເຄື່ອງພິມ USB',
      write,
      disconnect
    };
  } catch (error: any) {
    console.error('USB connection error:', error);
    throw new Error(error.message || 'ການເຊື່ອມຕໍ່ຜ່ານ USB ລົ້ມເຫຼວ.');
  }
}

/**
 * Draws a gorgeous shipping label onto an offscreen HTML5 Canvas.
 * Generates an optimized, highly readable black and white pixel layout.
 */
export function drawLabelToCanvas(
  order: Order,
  senderName: string,
  senderPhone: string,
  senderAddress: string,
  paperSize: '75x100' | '76x130' | '80x100' | '100x150' | '100x100',
  isPdfExport?: boolean
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create Canvas 2D Context');
  }

  const m = 1.44; // 1.2 * 1.2 = 1.44 (20% increase)

  // Configure high-resolution dimensions for thermal printers
  // POS-8610-L is 203 DPI (8 dots/mm)
  // 80mm width = 640 dots (printable is typically 576 dots)
  // Let's standardise the canvas width and scale the height proportionally
  let widthDots = 576; // 80mm standard printable width
  let heightDots = 720; // Proportional height (about 90mm or 100mm)

  if (paperSize === '75x100') {
    widthDots = 560; // 70mm printable
    heightDots = 800; // 100mm
  } else if (paperSize === '76x130') {
    widthDots = 576; // 72mm printable
    heightDots = 980; // 130mm
  } else if (paperSize === '80x100') {
    widthDots = 576; // 72mm printable
    heightDots = 800; // 100mm
  } else if (paperSize === '100x100') {
    widthDots = 800; // 100mm printable
    heightDots = 800; // 100mm
  } else if (paperSize === '100x150') {
    widthDots = 800; // 100mm printable
    heightDots = 1200; // 150mm
  }

  canvas.width = widthDots;
  canvas.height = heightDots;

  // Clear Canvas (White Background)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthDots, heightDots);

  // Set line styling
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;

  // 1. Draw outer border
  ctx.strokeRect(10, 10, widthDots - 20, heightDots - 20);

  // 2. HEADER BLOCK
  const headerHeight = 95;
  ctx.beginPath();
  ctx.moveTo(10, headerHeight);
  ctx.lineTo(widthDots - 10, headerHeight);
  ctx.stroke();

  // Draw shipping company box on left of header
  ctx.fillStyle = '#000000';
  ctx.fillRect(20, 20, 220, 55);
  ctx.fillStyle = '#ffffff';
  
  // Auto-scale shipping company font size based on length
  let shipCompany = order.shippingCompany ? order.shippingCompany.toUpperCase() : 'STANDARD';
  shipCompany = shipCompany.replace(/EXPRESS/g, '').trim();
  let companyFontSize = Math.round(22 * m);
  if (shipCompany.length > 12) companyFontSize = Math.round(18 * m);
  if (shipCompany.length > 16) companyFontSize = Math.round(14 * m);
  
  ctx.font = `bold ${companyFontSize}px "Noto Sans Lao", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shipCompany, 130, 485 - 437.5); // centered inside company box

  // Draw Order ID on right of header
  ctx.fillStyle = '#000000';
  ctx.font = `bold ${Math.round(26 * m)}px monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(order.id, widthDots - 25, 35);

  // Draw "ວັນທີພິມ / Print Date" below Order ID
  ctx.fillStyle = '#000000';
  ctx.font = `bold ${Math.round(16 * m)}px "Noto Sans Lao", sans-serif`;
  ctx.textAlign = 'right';
  const orderDate = new Date(order.createdAt);
  let formattedDate = '';
  if (!isNaN(orderDate.getTime())) {
    const day = String(orderDate.getDate()).padStart(2, '0');
    const month = String(orderDate.getMonth() + 1).padStart(2, '0');
    const year = String(orderDate.getFullYear()).slice(-2);
    formattedDate = `${day}/${month}/${year}`;
  } else {
    formattedDate = String(order.createdAt || '');
  }
  ctx.fillText(`ວັນທີ: ${formattedDate}`, widthDots - 25, 65);

  // 3. SENDER & RECEIVER BLOCKS
  // Vertical stack for Sender and Receiver
  const blockY = headerHeight;

  // SENDER INFO
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  ctx.font = `bold ${Math.round(16 * m)}px "Noto Sans Lao", sans-serif`;
  ctx.fillText('👤 ຜູ້ສົ່ງ (Sender)', 25, blockY + 15);

  let currentY = blockY + 42;
  ctx.font = `bold ${Math.round(27 * m)}px "Noto Sans Lao", sans-serif`;
  currentY = wrapText(ctx, senderName || 'ຮ້ານຄ້າປຣິນເທັກ (Printech)', 25, currentY, widthDots - 50, Math.round(29 * m));

  ctx.font = `bold ${Math.round(27 * m)}px monospace`;
  ctx.fillText(senderPhone || '020 99874789', 25, currentY);
  currentY += Math.round(32 * m);

  // Divider line
  ctx.beginPath();
  ctx.moveTo(25, currentY);
  ctx.lineTo(widthDots - 25, currentY);
  ctx.stroke();
  currentY += 15; // Gap after line

  // RECEIVER INFO
  ctx.font = `bold ${Math.round(18 * m)}px "Noto Sans Lao", sans-serif`;
  ctx.fillText('📥 ຜູ້ຮັບ (Receiver) *', 25, currentY);
  currentY += Math.round(25 * m);

  ctx.font = `bold ${Math.round(32 * m)}px "Noto Sans Lao", sans-serif`;
  currentY = wrapText(ctx, order.customerName, 25, currentY, widthDots - 50, Math.round(34 * m));

  ctx.font = `bold ${Math.round(32 * m)}px monospace`;
  ctx.fillText(order.customerPhone, 25, currentY);
  currentY += Math.round(36 * m);

  ctx.font = `bold ${Math.round(24 * m)}px "Noto Sans Lao", sans-serif`;
  currentY = wrapText(ctx, order.customerAddress, 25, currentY, widthDots - 50, Math.round(27 * m));
  currentY += Math.round(27 * m); 

  // 4. PAYMENT STATUS BLOCK (Huge, High Contrast)
  const paymentY = currentY + 30;
  const paymentHeight = 90;
  ctx.beginPath();
  // Draw top line for Payment block
  ctx.moveTo(10, paymentY);
  ctx.lineTo(widthDots - 10, paymentY);
  // Draw bottom line for Payment block
  ctx.moveTo(10, paymentY + paymentHeight);
  ctx.lineTo(widthDots - 10, paymentY + paymentHeight);
  ctx.stroke();

  if (order.paymentMethod === 'transfer') {
    // Paid via Transfer - solid bar with white text
    ctx.fillStyle = '#000000';
    ctx.fillRect(20, paymentY + 12, widthDots - 40, paymentHeight - 24);
    
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(28 * m)}px "Noto Sans Lao", sans-serif`;
    ctx.fillText('ຈ່າຍແລ້ວ (PAID)', widthDots / 2, paymentY + paymentHeight / 2);
  } else {
    // Cash on Delivery (COD)
    // Draw thick dashed outline for high attention
    ctx.fillStyle = '#000000';
    ctx.font = `bold ${Math.round(19 * m)}px "Noto Sans Lao", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('💵 ຍອດເກັບເງິນປາຍທາງ (C.O.D)', widthDots / 2, paymentY + 15);

    const formattedLAK = new Intl.NumberFormat('lo-LA', { style: 'currency', currency: 'LAK', maximumFractionDigits: 0 }).format(order.totalAmount);
    ctx.font = `bold ${Math.round(41 * m * 0.8)}px monospace`;
    ctx.fillText(formattedLAK, widthDots / 2, paymentY + 42);
  }

  // 5. PACKING LIST CHECKLIST
  const packingY = paymentY + paymentHeight;
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `bold ${Math.round(16 * m)}px "Noto Sans Lao", sans-serif`;
  ctx.fillText('📦 ລາຍການສິນຄ້າໃນກ່ອງ (Packing List):', 25, packingY + 15);

  // Render items with checkboxes
  let currentItemY = packingY + 45;
  
  order.items.forEach((item, index) => {
    if (currentItemY > heightDots - 60) return; // Prevent writing outside bottom border

    // Checkbox square (thicker border)
    ctx.lineWidth = 2.5;
    ctx.strokeRect(25, currentItemY, 18, 18);
    
    // Product text
    ctx.font = `bold ${Math.round(16 * m)}px "Noto Sans Lao", sans-serif`;
    ctx.fillText(item.productName, 55, currentItemY - 1);
    
    // Quantity
    ctx.font = `bold ${Math.round(18 * m)}px monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(`x${item.quantity}`, widthDots - 30, currentItemY - 1);
    ctx.textAlign = 'left';

    currentItemY += Math.round(34 * m);
  });


  return canvas;
}

/**
 * Word wraps text onto a 2D Canvas context (smarter Lao character wrapping)
 * Returns the final Y coordinate for the next element.
 */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let n = 0; n < words.length; n++) {
    const word = words[n];
    const wordWidth = ctx.measureText(word).width;
    
    // If a single contiguous word/sentence is wider than maxWidth (e.g. no spaces in Lao)
    if (wordWidth > maxWidth) {
      // First fill the accumulated line
      if (line) {
        ctx.fillText(line, x, currentY);
        currentY += lineHeight;
        line = '';
      }
      
      // Split the long string character-by-character
      for (let i = 0; i < word.length; i++) {
        const char = word[i];
        const testLine = line + char;
        if (ctx.measureText(testLine).width > maxWidth) {
          ctx.fillText(line, x, currentY);
          line = char;
          currentY += lineHeight;
        } else {
          line = testLine;
        }
      }
      // Add a trailing space for separation between split segments
      if (n < words.length - 1) {
        line += ' ';
      }
    } else {
      // Normal space-separated wrapping
      const testLine = line + word + ' ';
      const testWidth = ctx.measureText(testLine).width;
      if (testWidth > maxWidth) {
        ctx.fillText(line, x, currentY);
        line = word + ' ';
        currentY += lineHeight;
      } else {
        line = testLine;
      }
    }
  }
  
  if (line.trim().length > 0) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  
  return currentY;
}

/**
 * Compiles a monochrome canvas into a TSPL command stream
 */
export function compileCanvasToTSPL(
  canvas: HTMLCanvasElement,
  paperSize: '75x100' | '76x130' | '80x100' | '100x150' | '100x100'
): Uint8Array {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get context');

  const width = canvas.width;
  const height = canvas.height;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Calculate bytes per row (each pixel is 1 bit, padded to full byte)
  const widthBytes = Math.ceil(width / 8);

  // Initialize command array
  const encoder = new TextEncoder();
  const commands: string[] = [];

  // TSPL Setup Header
  let labelW = 80;
  let labelH = 100;
  if (paperSize === '75x100') {
    labelW = 75;
    labelH = 100;
  } else if (paperSize === '76x130') {
    labelW = 76;
    labelH = 130;
  } else if (paperSize === '80x100') {
    labelW = 80;
    labelH = 100;
  } else if (paperSize === '100x100') {
    labelW = 100;
    labelH = 100;
  } else if (paperSize === '100x150') {
    labelW = 100;
    labelH = 150;
  }

  commands.push(`SIZE ${labelW} mm,${labelH} mm\r\n`);
  commands.push('GAP 2 mm,0\r\n');
  commands.push('DIRECTION 1\r\n');
  commands.push('CLS\r\n');

  // Convert the commands string array to Uint8Array
  const headerBytes = encoder.encode(commands.join(''));

  // Create the TSPL BITMAP binary stream body
  // BITMAP x, y, width_bytes, height_dots, mode, binary_data
  const bitmapHeader = encoder.encode(`BITMAP 0,0,${widthBytes},${height},0,`);

  // Render pixels to 1-bit monochrome data
  // Standard TSPL: 0 = black, 1 = white
  const binaryData = new Uint8Array(widthBytes * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];

      // Convert transparent or white pixels to 1 (white), dark to 0 (black)
      const isBlack = a > 10 && (r + g + b) / 3 < 128;

      if (isBlack) {
        const byteIdx = y * widthBytes + Math.floor(x / 8);
        const bitIdx = 7 - (x % 8);
        binaryData[byteIdx] |= (1 << bitIdx); // TSPL BITMAP: 1 represents BLACK, 0 is white
      }
    }
  }

  // Combine into single payload: Header + BITMAP command header + binary pixels + PRINT + Feed
  const printFooter = encoder.encode('\r\nPRINT 1,1\r\n');

  const totalLength = headerBytes.length + bitmapHeader.length + binaryData.length + printFooter.length;
  const result = new Uint8Array(totalLength);

  let offset = 0;
  result.set(headerBytes, offset); offset += headerBytes.length;
  result.set(bitmapHeader, offset); offset += bitmapHeader.length;
  result.set(binaryData, offset); offset += binaryData.length;
  result.set(printFooter, offset);

  return result;
}

/**
 * Compiles a monochrome canvas into an ESC/POS command stream (fallback)
 */
export function compileCanvasToEscPos(canvas: HTMLCanvasElement): Uint8Array {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get context');

  const width = canvas.width;
  const height = canvas.height;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  const widthBytes = Math.ceil(width / 8);
  const encoder = new TextEncoder();

  // Initialize printer
  const initBytes = new Uint8Array([27, 64]); // ESC @ (Initialize)

  // ESC/POS GS v 0 command header: GS v 0 m xL xH yL yH
  // m=0 (normal)
  const xL = widthBytes & 0xFF;
  const xH = (widthBytes >> 8) & 0xFF;
  const yL = height & 0xFF;
  const yH = (height >> 8) & 0xFF;

  const bitmapHeader = new Uint8Array([29, 118, 48, 0, xL, xH, yL, yH]);

  const binaryData = new Uint8Array(widthBytes * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];

      const isBlack = a > 10 && (r + g + b) / 3 < 128;

      if (isBlack) {
        const byteIdx = y * widthBytes + Math.floor(x / 8);
        const bitIdx = 7 - (x % 8);
        binaryData[byteIdx] |= (1 << bitIdx); // ESC/POS: 1 is black
      }
    }
  }

  // Cut command: GS V 66 0
  const cutBytes = new Uint8Array([29, 86, 66, 0]);

  const totalLength = initBytes.length + bitmapHeader.length + binaryData.length + cutBytes.length;
  const result = new Uint8Array(totalLength);

  let offset = 0;
  result.set(initBytes, offset); offset += initBytes.length;
  result.set(bitmapHeader, offset); offset += bitmapHeader.length;
  result.set(binaryData, offset); offset += binaryData.length;
  result.set(cutBytes, offset);

  return result;
}
