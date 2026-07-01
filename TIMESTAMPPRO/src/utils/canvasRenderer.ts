import { DocumentationInfo, LocationData, OverlayConfig } from '../types';

/**
 * Format date based on selected template
 */
export function formatDate(date: Date, format: string): string {
  const day = String(date.getDate()).padStart(2, '0');
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  
  const MM = String(date.getMonth() + 1).padStart(2, '0');
  const YYYY = String(date.getFullYear());
  
  switch (format) {
    case 'DD-MM-YYYY':
      return `${day}-${MM}-${YYYY}`;
    case 'YYYY-MM-DD':
      return `${YYYY}-${MM}-${day}`;
    case 'DD Month YYYY':
      return `${day} ${monthNames[date.getMonth()]} ${YYYY}`;
    case 'Month DD, YYYY':
      return `${monthNames[date.getMonth()]} ${day}, ${YYYY}`;
    case 'DD MMM YYYY':
      return `${day} ${shortMonths[date.getMonth()]} ${YYYY}`;
    default:
      return `${day}/${MM}/${YYYY}`;
  }
}

/**
 * Format time based on selected template
 */
export function formatTime(date: Date, format: string): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  
  // AM/PM calculation
  const hr12 = date.getHours() % 12 || 12;
  const ampm = date.getHours() >= 12 ? 'PM' : 'AM';
  const strHr12 = String(hr12).padStart(2, '0');

  switch (format) {
    case 'HH:mm':
      return `${hours}:${minutes}`;
    case 'hh:mm:ss A':
      return `${strHr12}:${minutes}:${seconds} ${ampm}`;
    case 'HH:mm:ss':
    default:
      return `${hours}:${minutes}:${seconds}`;
  }
}

/**
 * Renders the timestamp overlay on an image file or base64 string
 */
export async function renderTimestampOverlay(
  imageSrc: string,
  docInfo: DocumentationInfo,
  location: LocationData,
  config: OverlayConfig,
  currentTimestamp: Date
): Promise<{ pngUrl: string; jpegUrl: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        // Set up Canvas to match real high-resolution image size
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memuat 2D context pada Canvas'));
          return;
        }

        const width = img.naturalWidth || img.width || 1280;
        const height = img.naturalHeight || img.height || 720;
        
        canvas.width = width;
        canvas.height = height;

        // Draw original image first
        ctx.drawImage(img, 0, 0, width, height);

        // Calculate dynamic spacing and font scale relative to canvas width
        // Base scale designed for 1280px width
        const scaleFactor = Math.max(0.4, width / 1280);
        
        // Map font sizes to actual pixel values scaled to canvas size
        let baseFontSize = 18;
        switch (config.customTextSize) {
          case 'small': baseFontSize = 14; break;
          case 'large': baseFontSize = 24; break;
          case 'xlarge': baseFontSize = 30; break;
          case 'medium':
          default: baseFontSize = 18; break;
        }
        
        const fontSizePx = Math.round(baseFontSize * scaleFactor);
        const leading = Math.round(fontSizePx * 1.35);
        const padding = Math.round(24 * scaleFactor);
        const margin = Math.round(20 * scaleFactor);

        // Prepare line content array
        const textLines: string[] = [];

        // Add Date & Time
        const dateStr = formatDate(currentTimestamp, config.dateFormat);
        const timeStr = formatTime(currentTimestamp, config.timeFormat);
        textLines.push(`WAKTU : ${dateStr} - ${timeStr}`);

        // Add GPS Coordinates
        textLines.push(`GPS   : Lat ${location.lat.toFixed(6)}, Lng ${location.lng.toFixed(6)}`);

        // Add Address
        if (location.fullAddress) {
          // Soft wrap address lines if they exceed maximum characters per line (e.g. 50 chars)
          const maxLineChars = 55;
          const addr = location.fullAddress;
          if (addr.length > maxLineChars) {
            // Split by space to wrap beautifully
            const words = addr.split(' ');
            let currentLine = 'LOKASI: ';
            words.forEach((word) => {
              if ((currentLine + word).length > maxLineChars) {
                textLines.push(currentLine.trim());
                currentLine = '        ' + word + ' ';
              } else {
                currentLine += word + ' ';
              }
            });
            if (currentLine.trim()) {
              textLines.push(currentLine.trim());
            }
          } else {
            textLines.push(`LOKASI: ${location.fullAddress}`);
          }
        }

        // Add Documentation details
        if (docInfo.companyName) {
          textLines.push(`PERSH : ${docInfo.companyName.toUpperCase()}`);
        }
        if (docInfo.projectName) {
          textLines.push(`PROYEK: ${docInfo.projectName.toUpperCase()}`);
        }
        if (docInfo.officerName) {
          textLines.push(`PETUGAS: ${docInfo.officerName.toUpperCase()}`);
        }
        if (docInfo.docNumber) {
          textLines.push(`NO.DOK: ${docInfo.docNumber}`);
        }
        if (docInfo.jobNotes) {
          textLines.push(`CATATAN: ${docInfo.jobNotes}`);
        }

        // Calculate card dimensions
        const maxTextWidth = textLines.reduce((max, line) => {
          ctx.font = `bold ${fontSizePx}px "JetBrains Mono", monospace`;
          const metrics = ctx.measureText(line);
          return Math.max(max, metrics.width);
        }, 0);

        const cardWidth = maxTextWidth + (padding * 2);
        // If there's a company logo, expand the height to draw the logo at the top or bottom of the text block
        const hasLogo = !!docInfo.companyLogo;
        const logoHeight = hasLogo ? Math.round(60 * scaleFactor * config.logoScale) : 0;
        const logoSpacing = hasLogo ? Math.round(12 * scaleFactor) : 0;

        const cardHeight = (textLines.length * leading) + (padding * 2) + logoHeight + logoSpacing;

        // Determine X and Y coordinates based on Corner Overlay Config
        let cardX = margin;
        let cardY = margin;

        switch (config.position) {
          case 'top-right':
            cardX = width - cardWidth - margin;
            cardY = margin;
            break;
          case 'bottom-left':
            cardX = margin;
            cardY = height - cardHeight - margin;
            break;
          case 'bottom-right':
            cardX = width - cardWidth - margin;
            cardY = height - cardHeight - margin;
            break;
          case 'top-left':
          default:
            cardX = margin;
            cardY = margin;
            break;
        }

        // Prevent clipping if width/height constraints are exceeded
        if (cardX < 0) cardX = 4;
        if (cardY < 0) cardY = 4;
        if (cardX + cardWidth > width) cardX = width - cardWidth - 4;
        if (cardY + cardHeight > height) cardY = height - cardHeight - 4;

        // Draw Background semi-transparent overlay box if enabled (strongly recommended for outdoor environments)
        if (config.showBackground) {
          ctx.fillStyle = `rgba(15, 23, 42, ${config.backgroundOpacity})`;
          // Draw neat round-cornered box
          const radius = Math.round(12 * scaleFactor);
          ctx.beginPath();
          ctx.moveTo(cardX + radius, cardY);
          ctx.lineTo(cardX + cardWidth - radius, cardY);
          ctx.quadraticCurveTo(cardX + cardWidth, cardY, cardX + cardWidth, cardY + radius);
          ctx.lineTo(cardX + cardWidth, cardY + cardHeight - radius);
          ctx.quadraticCurveTo(cardX + cardWidth, cardY + cardHeight, cardX + cardWidth - radius, cardY + cardHeight);
          ctx.lineTo(cardX + radius, cardY + cardHeight);
          ctx.quadraticCurveTo(cardX, cardY + cardHeight, cardX, cardY + cardHeight - radius);
          ctx.lineTo(cardX, cardY + radius);
          ctx.quadraticCurveTo(cardX, cardY, cardX + radius, cardY);
          ctx.closePath();
          ctx.fill();

          // Add subtle dark blue border line
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
          ctx.lineWidth = Math.max(1, Math.round(2 * scaleFactor));
          ctx.stroke();
        }

        // Draw Logo inside Card if uploaded
        let currentTextY = cardY + padding + (fontSizePx * 0.8);
        
        if (hasLogo) {
          const logoImg = new Image();
          logoImg.onload = () => {
            try {
              // Calculate width proportional to original ratio
              const origRatio = logoImg.naturalWidth / logoImg.naturalHeight;
              const logoW = Math.round(logoHeight * origRatio);

              // Center logo inside card horizontally or place left
              const logoX = cardX + padding;
              ctx.drawImage(logoImg, logoX, cardY + padding, logoW, logoHeight);

              // Adjust text Y offset downward below logo
              currentTextY = cardY + padding + logoHeight + logoSpacing + (fontSizePx * 0.8);

              // Draw Text lines
              ctx.fillStyle = config.textColor;
              ctx.font = `bold ${fontSizePx}px "JetBrains Mono", monospace`;
              
              // Shadow/Outline effect for extra crisp readability on all backgrounds
              ctx.shadowColor = config.shadowColor || 'rgba(0,0,0,0.85)';
              ctx.shadowBlur = Math.round(4 * scaleFactor);
              ctx.shadowOffsetX = Math.round(1.5 * scaleFactor);
              ctx.shadowOffsetY = Math.round(1.5 * scaleFactor);

              textLines.forEach((line) => {
                ctx.fillText(line, cardX + padding, currentTextY);
                currentTextY += leading;
              });

              // Complete and output formats
              const pngUrl = canvas.toDataURL('image/png');
              const jpegUrl = canvas.toDataURL('image/jpeg', 0.95);
              resolve({ pngUrl, jpegUrl });
            } catch (err) {
              reject(err);
            }
          };
          logoImg.onerror = () => {
            // Draw text anyway if logo loading fails
            ctx.fillStyle = config.textColor;
            ctx.font = `bold ${fontSizePx}px "JetBrains Mono", monospace`;
            textLines.forEach((line) => {
              ctx.fillText(line, cardX + padding, currentTextY);
              currentTextY += leading;
            });
            resolve({
              pngUrl: canvas.toDataURL('image/png'),
              jpegUrl: canvas.toDataURL('image/jpeg', 0.95)
            });
          };
          logoImg.src = docInfo.companyLogo;
        } else {
          // Draw Text lines (No logo)
          ctx.fillStyle = config.textColor;
          ctx.font = `bold ${fontSizePx}px "JetBrains Mono", monospace`;

          // Shadow/Outline effect for crisp text
          ctx.shadowColor = config.shadowColor || 'rgba(0,0,0,0.85)';
          ctx.shadowBlur = Math.round(4 * scaleFactor);
          ctx.shadowOffsetX = Math.round(1.5 * scaleFactor);
          ctx.shadowOffsetY = Math.round(1.5 * scaleFactor);

          textLines.forEach((line) => {
            ctx.fillText(line, cardX + padding, currentTextY);
            currentTextY += leading;
          });

          const pngUrl = canvas.toDataURL('image/png');
          const jpegUrl = canvas.toDataURL('image/jpeg', 0.95);
          resolve({ pngUrl, jpegUrl });
        }

      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      reject(new Error('Gagal memproses gambar latar belakang.'));
    };
    img.src = imageSrc;
  });
}
