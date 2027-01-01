import { isHinduWeddingEventType, isWeddingEventType } from "@/config/event-forms";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Booking, Customer, PaymentRecord } from "@/types";

function esc(value?: string | number | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function line(value?: string | number | null, fallback = ""): string {
  const v = String(value ?? "").trim();
  return v ? esc(v) : fallback;
}

function optDate(value?: string | null): string {
  const v = String(value ?? "").trim();
  return v ? formatDate(v) : "";
}

export interface PrintNKFormParams {
  booking: Booking;
  customer: Customer | null;
  payments: PaymentRecord[];
  includeGurukkalPage?: boolean;
  mode?: "print" | "download";
}

function buildNKApplicationDocumentHtml(
  params: PrintNKFormParams,
  forCanvasCapture: boolean
): string {
  const { booking, customer, payments } = params;
  const d = booking.eventDetails || {};
  const isWedding = isWeddingEventType(booking.eventType);
  const isHindu = isHinduWeddingEventType(booking.eventType);
  const isPuberty = booking.eventType === "Puberty Function";
  const isBirthday = booking.eventType === "Birthday Party";
  const isSpecial = booking.eventType === "Special events";
  const isSinglePageEvent = !isWedding && !isPuberty;
  const showGurukkal = params.includeGurukkalPage ?? isHindu;

  const firstPayment = payments[0];
  const billNo = d.billNo || firstPayment?.id || "";

  const eventTypeTamil =
    booking.eventType === "Hindu Wedding" ||
    (booking.eventType as string) === "Tamil Wedding"
      ? "இந்து திருமணம்"
      : booking.eventType === "Christian Wedding"
        ? "கிறிஸ்தவ திருமணம்"
        : booking.eventType === "Birthday Party"
          ? "பிறந்தநாள் விழா"
          : booking.eventType === "Puberty Function"
            ? "பூப்புனித நீராட்டு விழா"
            : booking.eventType === "Special events"
              ? "சிறப்பு நிகழ்வு"
              : "பிற நிகழ்வு";

  const logoSrc =
    typeof window !== "undefined"
      ? `${window.location.origin}/images/nk-logo.png`
      : "/images/nk-logo.png";

  const buildPageHeaderHtml = (showAppNo = false) => `
      <div class="header-box">
        <div class="header-top">
          <div class="header-brand">
            <img src="${logoSrc}" alt="NK Function Hall" class="header-logo" />
            <div>
              <div class="since">Since 1999</div>
              <div class="brand-main">NK FUNCTION HALL</div>
              <div class="tagline">Your Life Begins Here</div>
            </div>
          </div>
          <div class="contact-right">
            <div>Office - 021 224 2422 | Viber only - 0750375754</div>
            <div>Hotline - 0770366300 | E-mail - nkfunctionhall@gmail.com</div>
            <div>Facebook - Nk function hall</div>
            ${showAppNo ? `<div class="app-no-inline">விண்ணப்ப இல: ${booking.id && booking.id !== "DRAFT" ? esc(booking.id) : "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"}</div>` : ""}
          </div>
        </div>
      </div>
  `;

  const gurukkalPageHtml = showGurukkal
    ? `
    <div class="page page-break">
      <div class="watermark">NK HALL</div>
      <div class="page-content">
      ${buildPageHeaderHtml(false)}
      <h2 class="section-title-center">குருக்கள் கூட்டிவரின் கடைப்பிடிக்க வேண்டியவை</h2>

      <div class="rule-block">
        <p class="rule-heading">☞ மண்டபத்தில் தரப்படும் பொருட்கள்:</p>
        <div class="clean-list">
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>அரசாணி (முள்முருக்கந்தடி)</span></div>
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>அம்மி</span></div>
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>சிறியது - 2, பெரியது - 9 கும்பம் வைக்கும் மரப்பெட்டி மட்டும் தரப்படும்.</span></div>
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>ஓமகுண்டம்:</span></div>
          <div class="clean-sublist">
            <div class="clean-item"><span class="bullet-check">&#10003;</span><span>நெய்தீபம் ஏற்றுதல் நன்று.</span></div>
            <div class="clean-item"><span class="bullet-check">&#10003;</span><span>சமுத்துக்கட்டைகள் பாவித்து ஓமம் வளர்ப்பின் புகை அதிகமாக வரும் சமுத்தை முற்றாகத் தவிர்த்துப் பயன்படுத்துதல் நன்று.</span></div>
            <div class="clean-item"><span class="bullet-check">&#10003;</span><span>ஓமகுண்டத்தை குறுகியநேரம் பாவிப்பது நன்று.</span></div>
          </div>
        </div>
        <p class="note-text"><strong>குறிப்பு:</strong> இக்காரணங்கள் உங்கள் நன்மைக்காகவே கூறப்படுகின்றது. AC hall என்பதனால் புகை வெளியேறாத பட்சத்தில் புகைப்படங்கள், வீடியோக்களோ எடுக்க முடியாது. அதனால் உங்கள் அசௌகரியங்களைத் தவிர்ப்பதற்காகக் கூறப்படுகின்றது.</p>
      </div>

      <div class="rule-block">
        <p class="rule-heading">☞ கொண்டுவரவேண்டிய பொருட்கள்:</p>
        <div class="clean-list">
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>கற்கண்டு + பொட்டுக்கடலை</span></div>
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>அறுகரிசி</span></div>
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>செம்புகள், தட்டுக்கள், கத்தி, குத்துவிளக்குகள், காமாட்சிவிளக்கு, பலகைக்கட்டை, மோதிரப்பானை, தானத்திற்குரிய தட்டுக்கள், வாழைப்பழதிரி தட்டு உற்பட நிகழ்விற்குத் தேவையான பொருட்கள் அனைத்தும் கொண்டுவரப்படவேண்டும். கொண்டுவராத பட்சத்தில் மண்டப ஊழியர்களுக்கு இடையூறு விளைவிக்கவேண்டாம்.</span></div>
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>நிகழ்விற்குத் தேவையான அனைத்துப் பொருட்களையும் கொண்டுவந்து எடுத்துச்செல்லும்போது சரிபார்த்து எடுத்துச்செல்லுங்கள்.</span></div>
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>உங்கள் பொருட்களுக்கு நீங்களே பொறுப்பு. உங்கள் பொருட்கள் காணவில்லை எனில் நிர்வாகம் பொறுப்பேற்க மாட்டாது.</span></div>
        </div>
        <p class="note-text"><strong>குறிப்பு:</strong> திருமண வைபவத்தில் பாவிக்கப்படும் பொருட்கள் (அம்மி, அரசாணி, ஓமகுண்டம், குத்துவிளக்குகள், கும்பம் வைத்த பெட்டிகள், தட்டுக்கள்) அனைத்துப் பொருட்களையும் வீடியோ எடுப்பதற்குத் தடையாக இருப்பதனால் அனைத்தையும் சம்பந்தப்பட்ட குருக்கள் அல்லது உதவியாளர் அல்லது விழாவிற்குப் பொறுப்பானவர் அகற்றுதல் வேண்டும். மண்டப ஊழியர்களை அழைக்க வேண்டாம்.</p>
      </div>

      <div class="rule-block">
        <div class="clean-list">
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>தங்களின் ஒழுங்குகள் அனைத்தும் முதல் நாள் இரவு 8.00 PM மணிக்கு முன்னரே அல்லது நிகழ்வு அன்று காலை 6.00 AM மணிக்குப் பிறகே தான் ஒழுங்குபடுத்த முடியும்.</span></div>
          <div class="clean-item"><span class="bullet-dot">&bull;</span><span>நிகழ்விற்குத் தேவையான அனைத்துப் பொருட்களையும் முதல் நாள் கொண்டுவந்து வைப்பின் இரவு 7.00 PM மணிக்கு முன்னரே கொண்டுவந்து வைக்கவும். நேரம் தாழ்த்தி வந்து இடையூறு விளைவிக்க வேண்டாம்.</span></div>
        </div>
      </div>

      <h3 class="sub-heading">குருக்கள் பற்றிய விபரம்</h3>
      <table class="field-table">
        <tr>
          <td class="label">குருக்களின் பெயர்:</td>
          <td class="val">${line(d.gurukkalName)}</td>
          <td class="label">தொலைபேசி இலக்கம்:</td>
          <td class="val">${line(d.gurukkalPhone)}</td>
        </tr>
        <tr>
          <td class="label">உதவியாளர் பெயர்:</td>
          <td class="val">${line(d.assistantName)}</td>
          <td class="label">தொலைபேசி இலக்கம்:</td>
          <td class="val">${line(d.assistantPhone)}</td>
        </tr>
        <tr>
          <td class="label">விண்ணப்பதாரியின் பெயர்:</td>
          <td class="val">${line(d.applicantName || customer?.fullName || booking.customerName)}</td>
          <td class="label">தொலைபேசி இலக்கம்:</td>
          <td class="val">${line(d.phone1 || customer?.phone1 || booking.contactInfo)}</td>
        </tr>
      </table>

      <p class="declaration">
        எங்களிடம் வழங்கப்பட்ட பொருட்கள் சேதமின்றி மண்டபத்தில் ஒப்படைத்து, அத்துடன் குருக்கள் சம்பந்தப்பட்ட அனைத்து விடயங்களையும் மண்டபத்தின் நிபந்தனைக்கு அமைய விழா ஒழுங்கமைப்பாளராகிய எங்களின் மேற்பார்வையிலேயே அனைத்து விடயங்களையும் செய்வோம் என உறுதியளிக்கின்றோம்.
      </p>

      <div class="signature-row">
        <div>திகதி: <span class="sig-line">${optDate(booking.bookingDate) || "&nbsp;"}</span></div>
        <div>விண்ணப்பதாரியின் கையொப்பம்: <span class="sig-line">&nbsp;</span></div>
      </div>
      </div>
    </div>
    `
    : "";

  return `<!DOCTYPE html>
<html lang="ta">
<head>
  <meta charset="UTF-8" />
  <title>NK Function Hall - ${esc(booking.id)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: ${forCanvasCapture ? "0" : "16px"};
      background: ${forCanvasCapture ? "#ffffff" : "#eef1f5"};
      color: #111827;
      font-family: 'Noto Sans Tamil', 'Latha', sans-serif;
      font-size: 12px;
      line-height: 1.44;
    }
    .toolbar {
      max-width: 794px;
      margin: 0 auto 14px;
      display: ${forCanvasCapture ? "none" : "flex"};
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      background: #0F2942;
      color: #ffffff;
      border: none;
      padding: 9px 16px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-outline {
      background: #ffffff;
      color: #0F2942;
      border: 1px solid #cbd5e1;
    }
    .page {
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      width: 794px;
      min-height: 1123px;
      margin: ${forCanvasCapture ? "0" : "0 auto 16px"};
      background: #ffffff;
      padding: 28px 40px 24px;
      border: ${forCanvasCapture ? "none" : "1px solid #cbd5e1"};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-32deg);
      font-size: 86px;
      font-weight: 800;
      letter-spacing: 12px;
      color: rgba(15, 41, 66, 0.07);
      white-space: nowrap;
      pointer-events: none;
      user-select: none;
      z-index: 0;
    }
    .page-content {
      position: relative;
      z-index: 1;
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .page-break { page-break-before: always; }
    .header-box {
      border: 1.5px solid #0F2942;
      padding: 10px 14px;
      margin-bottom: 8px;
    }
    .header-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
    }
    .header-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .header-brand > div {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 2px;
    }
    .header-logo {
      width: 58px;
      height: 58px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .brand-main {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 20px;
      font-weight: 700;
      color: #6B0A14;
      letter-spacing: 0.8px;
      line-height: 1.15;
    }
    .brand-ta {
      font-size: 14.5px;
      font-weight: 700;
      color: #0F2942;
    }
    .since {
      font-size: 10px;
      font-weight: 600;
      color: #64748b;
      line-height: 1.2;
      letter-spacing: 0.4px;
    }
    .tagline {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 11px;
      color: #8d6b20;
      font-style: italic;
      line-height: 1.2;
    }
    .app-no-inline {
      display: inline-flex;
      align-items: center;
      margin-top: 4px;
      border: 1px solid #0F2942;
      padding: 3px 10px;
      font-weight: 700;
      font-size: 11px;
      line-height: 1.25;
      color: #0F2942;
      white-space: nowrap;
    }
    .contact-right {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      text-align: right;
      font-size: 10.2px;
      color: #334155;
      line-height: 1.4;
      gap: 1px;
    }
    .intro-rule {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      padding: 6px 10px;
      font-size: 10.8px;
      margin-bottom: 8px;
      line-height: 1.42;
    }
    .field-table {
      width: 100%;
      table-layout: fixed;
      border-collapse: collapse;
      margin-bottom: 7px;
    }
    .field-table td {
      padding: 4px 5px;
      vertical-align: middle;
      font-size: 11.8px;
      word-break: break-word;
    }
    .field-table td.label {
      font-weight: 600;
      width: 26%;
      color: #0F2942;
      line-height: 1.35;
    }
    .field-table td.val {
      border-bottom: 1px dotted #64748b;
      width: 24%;
    }
    .hall-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 1.5px solid #0F2942;
      padding: 2px 10px;
      min-height: 22px;
      line-height: 1;
      font-weight: 700;
      color: #0F2942;
      vertical-align: middle;
    }
    .policy-note {
      margin: 6px 0;
      padding: 6px 10px;
      background: #fafafa;
      border-left: 3px solid #0F2942;
      font-size: 10.8px;
      line-height: 1.42;
    }
    .ban-notice {
      margin: 10px 0;
      padding: 8px 10px;
      border: 1px solid #dc2626;
      background: #fef2f2;
      color: #991b1b;
      font-weight: 600;
      font-size: 11.8px;
    }
    .menu-box {
      border: 1px solid #cbd5e1;
      padding: 8px 10px;
      margin: 8px 0;
      font-size: 11.8px;
    }
    .declaration {
      margin-top: 12px;
      font-size: 11.8px;
      text-align: justify;
    }
    .financial-box {
      margin-top: 14px;
      border: 1.5px solid #0F2942;
      padding: 10px 12px;
    }
    .signature-row {
      margin-top: 64px;
      padding-top: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 12px;
      font-weight: 600;
    }
    .sig-line {
      display: inline-block;
      min-width: 150px;
      border-bottom: 1px dotted #334155;
      padding: 0 6px 1px;
      text-align: center;
      vertical-align: baseline;
      line-height: 1.2;
    }
    .section-title-center {
      text-align: center;
      font-size: 14.5px;
      font-weight: 700;
      text-decoration: underline;
      margin: 6px 0 8px;
      color: #0F2942;
    }
    .sub-heading {
      font-size: 13.5px;
      font-weight: 700;
      color: #0F2942;
      margin: 12px 0 6px;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 3px;
    }
    .rule-block { margin-bottom: 10px; font-size: 11.8px; }
    .rule-heading { font-weight: 700; margin: 0 0 5px; color: #0F2942; }
    .clean-list { margin: 0 0 6px 6px; padding: 0; }
    .clean-sublist { margin: 2px 0 4px 20px; padding: 0; }
    .clean-item {
      display: flex;
      align-items: flex-start;
      gap: 7px;
      margin-bottom: 4px;
      line-height: 1.55;
    }
    .bullet-dot {
      flex-shrink: 0;
      width: 10px;
      font-weight: 700;
      color: #0F2942;
      line-height: 1.55;
    }
    .bullet-check {
      flex-shrink: 0;
      width: 12px;
      font-weight: 700;
      color: #0F2942;
      line-height: 1.55;
    }
    .note-text { margin: 5px 0; font-size: 11px; color: #334155; }
    .page-compact {
      padding: 18px 34px 16px;
    }
    .page-compact .header-box {
      padding: 7px 12px;
      margin-bottom: 5px;
    }
    .page-compact .section-title-center {
      margin: 3px 0 5px;
      font-size: 13.5px;
    }
    .page-compact .intro-rule {
      padding: 4px 8px;
      margin-bottom: 5px;
      font-size: 10px;
      line-height: 1.32;
    }
    .page-compact .field-table {
      margin-bottom: 4px;
    }
    .page-compact .field-table td {
      padding: 2.5px 5px;
      font-size: 11px;
    }
    .page-compact .policy-note {
      margin: 4px 0;
      padding: 4px 8px;
      font-size: 9.8px;
      line-height: 1.32;
    }
    .page-compact .menu-box {
      margin: 5px 0;
      padding: 5px 8px;
      font-size: 10.5px;
      line-height: 1.32;
    }
    .page-compact .ban-notice {
      margin: 5px 0;
      padding: 5px 8px;
      font-size: 10.8px;
    }
    .page-compact .declaration {
      margin-top: 6px;
      margin-bottom: 6px;
      font-size: 10.5px;
      line-height: 1.35;
    }
    .page-compact .financial-box {
      margin-top: 6px;
      padding: 6px 10px;
    }
    .page-compact .signature-row {
      margin-top: 22px;
      padding-top: 6px;
      font-size: 11.5px;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none !important; }
      .page {
        margin: 0;
        padding: 6px 10px;
        border: none;
        width: 100%;
        min-height: auto;
        break-inside: avoid;
      }
      .page-break {
        page-break-before: always;
        break-before: page;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-outline" onclick="window.close()">Close</button>
    <button class="btn" onclick="window.print()">Print</button>
  </div>

  <!-- PAGE 1 -->
  <div class="page${isSinglePageEvent ? " page-compact" : ""}">
    <div class="watermark">NK HALL</div>
    <div class="page-content">
    ${buildPageHeaderHtml(true)}
    ${
      isPuberty
        ? `
    <h2 class="section-title-center">பூப்புனிதநீராட்டு விழா விண்ணப்பப்படிவம்</h2>

    <div class="intro-rule">
      விழாவிற்கான முழுத்தொகையிலிருந்து 1/4 பகுதி முற்பணம் செலுத்த வேண்டும். 1/4 பங்கு முற்பணத்திலிருந்து 1/3 விழா இடைநிறுத்தும் பட்சத்தில் பணம் மீளதரப்படும். விழா இடைநிறுத்தும் காலப்பகுதியை ஒரு மாதத்திற்கு முன்னர் அறிவிக்க வேண்டும். விழா இடைநிறுத்தும் சூழ்நிலை ஆராயப்பட்ட பின் பணம் பெறும் திகதி அறிவிக்கப்படும்.
    </div>

    <table class="field-table">
      <tr>
        <td class="label">விண்ணப்பதாரியின் பெயர்:</td>
        <td class="val" colspan="3">${line(d.applicantName || customer?.fullName || booking.customerName)}</td>
      </tr>
      <tr>
        <td class="label">முகவரி:</td>
        <td class="val" colspan="3">${line(d.applicantAddress || customer?.address)}</td>
      </tr>
      <tr>
        <td class="label">தொலைபேசி இல (1):</td>
        <td class="val">${line(d.phone1 || customer?.phone1 || booking.contactInfo)}</td>
        <td class="label">தொலைபேசி இல (2):</td>
        <td class="val">${line(d.phone2 || customer?.phone2)}</td>
      </tr>
      <tr>
        <td class="label">அப்பா பெயர் (மகளுடைய):</td>
        <td class="val" colspan="3">${line(d.fatherName)}</td>
      </tr>
      <tr>
        <td class="label">அம்மா பெயர் (மகளுடைய):</td>
        <td class="val" colspan="3">${line(d.motherName)}</td>
      </tr>
      <tr>
        <td class="label">மகள் பெயர்:</td>
        <td class="val" colspan="3">${line(d.daughterName || d.functionPersonName)}</td>
      </tr>
      <tr>
        <td class="label">முகவரி:</td>
        <td class="val" colspan="3">${line(d.daughterAddress || customer?.address)}</td>
      </tr>
      <tr>
        <td class="label">பெற்றோர் தொலைபேசி இல (1):</td>
        <td class="val">${line(d.parentPhone1)}</td>
        <td class="label">பெற்றோர் தொலைபேசி இல (2):</td>
        <td class="val">${line(d.parentPhone2)}</td>
      </tr>
      <tr>
        <td class="label">நடைபெறும் திகதி:</td>
        <td class="val">${optDate(booking.eventDate)}</td>
        <td class="label">மண்டபம்:</td>
        <td class="val"><span class="hall-box">${esc(booking.hall)}</span></td>
      </tr>
      <tr>
        <td class="label">முகூர்த்த நேரம்:</td>
        <td class="val">${line(d.muhurthamTime)}</td>
        <td class="label">5Hours AC நேரம்:</td>
        <td class="val">${line(d.acHoursTime)}</td>
      </tr>
      <tr>
        <td class="label">கேக் வெட்டுஇருப்பின் நேரம்:</td>
        <td class="val" colspan="3">${line(d.cakeCuttingTime)}</td>
      </tr>
      <tr>
        <td class="label">ஊஞ்சல்:</td>
        <td class="val">${line(d.oonjal)}</td>
        <td class="label">பல்லக்கு:</td>
        <td class="val">${line(d.pallakku)}</td>
      </tr>
      <tr>
        <td class="label">அடுக்குவிளக்கு:</td>
        <td class="val">${line(d.adukkuVilakku)}</td>
        <td class="label">பூதட்டு (5, 7, 9, 11):</td>
        <td class="val">${line(d.pooThattu)}</td>
      </tr>
      <tr>
        <td class="label">குத்துவிளக்கு (5, 7, 9, 11):</td>
        <td class="val">${line(d.kuthuVilakku)}</td>
        <td class="label">காமாட்சிவிளக்கு (5, 7, 9, 11):</td>
        <td class="val">${line(d.kamatchiVilakku)}</td>
      </tr>
      <tr>
        <td class="label">மயில்விளக்கு (5, 7, 9, 11):</td>
        <td class="val">${line(d.mayilVilakku)}</td>
        <td class="label">தட்டு (11) / ஆண்டாள்மாலை:</td>
        <td class="val">${line([d.thattu11, d.aandalMaalai].filter(Boolean).join(" / "))}</td>
      </tr>
      <tr>
        <td class="label" colspan="2">பூக்கொட்டுதல் (வெளியில் இருந்து கொண்டுவர முடியாது):</td>
        <td class="val" colspan="2">${line(d.flowerShower)}</td>
      </tr>
      <tr>
        <td class="label">மதிய போசனம் ஆரம்பிக்கும் நேரம்:</td>
        <td class="val" colspan="3">${line(d.lunchStartTime)}</td>
      </tr>
    </table>

    <div class="policy-note">
      உங்களுக்கு வழங்கப்பட்ட 5 மணித்தியாலத்தினுள் மதிய போசனம் வழங்கப்படும். விழாவிற்காக மேலதிக நேரம் எடுக்கும் பட்சத்தில் உணவு வழங்கப்படமாட்டாது. மேலதிக நேரம் தேவைப்படும் பட்சத்தில் அலுவலகத்தில் பணம் செலுத்திய பின்னரே AC &amp; Light தொடர்ந்து பாவிக்க முடியும்.
    </div>

    <table class="field-table">
      <tr>
        <td class="label">தவில் கொண்டுவரின்:</td>
        <td class="val">${line(d.thavilOption)}</td>
        <td class="label">NK தவில்:</td>
        <td class="val">${line(d.nkThavil)}</td>
      </tr>
      <tr>
        <td class="label" colspan="2">விருந்தினர்களின் தொகை (5 நாட்களில் அறிவிக்கவும்):</td>
        <td class="val" colspan="2">${booking.guestCount ? esc(booking.guestCount) : ""}</td>
      </tr>
    </table>
    `
        : isWedding
          ? `
    <h2 class="section-title-center">${esc(eventTypeTamil)} விண்ணப்பப்படிவம்</h2>

    <div class="intro-rule">
      விழாவிற்கான முழுத்தொகையிலிருந்து 1/4 பகுதி முற்பணம் செலுத்த வேண்டும். 1/4 பங்கு முற்பணத்திலிருந்து 1/3 விழா இடைநிறுத்தும் பட்சத்தில் பணம் மீளதரப்படும். விழா இடைநிறுத்தும் காலப்பகுதியை ஒரு மாதத்திற்கு முன்னர் அறிவிக்க வேண்டும். விழா இடைநிறுத்தும் சூழ்நிலை ஆராயப்பட்ட பின் பணம் பெறும் திகதி அறிவிக்கப்படும்.
    </div>

    <table class="field-table">
      <tr>
        <td class="label">விண்ணப்பதாரியின் பெயர்:</td>
        <td class="val" colspan="3">${line(d.applicantName || customer?.fullName || booking.customerName)}</td>
      </tr>
      <tr>
        <td class="label">முகவரி:</td>
        <td class="val" colspan="3">${line(d.applicantAddress || customer?.address)}</td>
      </tr>
      <tr>
        <td class="label">தொலைபேசி இல (1):</td>
        <td class="val">${line(d.phone1 || customer?.phone1 || booking.contactInfo)}</td>
        <td class="label">பெயர் (1):</td>
        <td class="val">${line(d.contactName1 || customer?.fullName || booking.customerName)}</td>
      </tr>
      <tr>
        <td class="label">தொலைபேசி இல (2):</td>
        <td class="val">${line(d.phone2 || customer?.phone2)}</td>
        <td class="label">பெயர் (2):</td>
        <td class="val">${line(d.contactName2)}</td>
      </tr>
      <tr>
        <td class="label">தொலைபேசி இல (3):</td>
        <td class="val">${line(d.phone3)}</td>
        <td class="label">பெயர் (3):</td>
        <td class="val">${line(d.contactName3)}</td>
      </tr>
      <tr>
        <td class="label">நிகழ்ச்சியின் தன்மை:</td>
        <td class="val">${esc(eventTypeTamil)}</td>
        <td class="label">மண்டபம் (NK):</td>
        <td class="val"><span class="hall-box">${esc(booking.hall)}</span></td>
      </tr>
      <tr>
        <td class="label">மணமகன் பெயர் (மகன்):</td>
        <td class="val">${line(d.groomName)}</td>
        <td class="label">வரும் நேரம்:</td>
        <td class="val">${line(d.groomArrivalTime)}</td>
      </tr>
      <tr>
        <td class="label">முகவரி (மணமகன்):</td>
        <td class="val" colspan="3">${line(d.groomAddress)}</td>
      </tr>
      <tr>
        <td class="label">மணமகள் பெயர் (மகள்):</td>
        <td class="val" colspan="3">${line(d.brideName)}</td>
      </tr>
      <tr>
        <td class="label">முகவரி (மணமகள்):</td>
        <td class="val" colspan="3">${line(d.brideAddress)}</td>
      </tr>
      <tr>
        <td class="label">நடைபெறும் திகதி:</td>
        <td class="val">${optDate(booking.eventDate)}</td>
        <td class="label">நிகழ்வு நேரம்:</td>
        <td class="val">${line(booking.eventTime)}</td>
      </tr>
      <tr>
        <td class="label">முகூர்த்த நேரம்:</td>
        <td class="val">${line(d.muhurthamTime)}</td>
        <td class="label">5Hours AC நேரம்:</td>
        <td class="val">${line(d.acHoursTime)}</td>
      </tr>
      <tr>
        <td class="label">மதிய போசனம் ஆரம்பிக்கும் நேரம்:</td>
        <td class="val" colspan="3">${line(d.lunchStartTime)}</td>
      </tr>
    </table>

    <div class="policy-note">
      உங்களுக்கு வழங்கப்பட்ட 5 மணித்தியாலத்தினுள் மதிய போசனம் வழங்கப்படும். விழாவிற்காக மேலதிக நேரம் எடுக்கும் பட்சத்தில் உணவு வழங்கப்படமாட்டாது. மேலதிக நேரம் தேவைப்படும் பட்சத்தில் அலுவலகத்தில் பணம் செலுத்திய பின்னரே AC &amp; Light தொடர்ந்து பாவிக்க முடியும்.
      <br />
      <strong>விருந்தினர்களின் தொகை 5 நாட்களில் அறிவித்து மிகுதி பணமும் செலுத்த வேண்டும்.</strong>
    </div>

    <table class="field-table">
      <tr>
        <td class="label">விருந்தினர்களின் தொகை:</td>
        <td class="val">${booking.guestCount ? esc(booking.guestCount) : ""}</td>
        <td class="label">விளக்கு தேவைப்படின்:</td>
        <td class="val">${line(d.lampRequired)}</td>
      </tr>
      <tr>
        <td class="label">மேலதிக மாலை தேவைப்படின்:</td>
        <td class="val" colspan="3">${line(d.extraGarland)}</td>
      </tr>
      ${
        isHindu
          ? `
      <tr>
        <td class="label">குருக்கள் கூட்டிவரின் பெயர்:</td>
        <td class="val">${line(d.gurukkalName)}</td>
        <td class="label">TP NO:</td>
        <td class="val">${line(d.gurukkalPhone)}</td>
      </tr>
      <tr>
        <td class="label">உதவியாளர் பெயர்:</td>
        <td class="val">${line(d.assistantName)}</td>
        <td class="label">TP NO:</td>
        <td class="val">${line(d.assistantPhone)}</td>
      </tr>
      `
          : ""
      }
      <tr>
        <td class="label">தவில் கொண்டுவரின்:</td>
        <td class="val">${line(d.thavilOption)}</td>
        <td class="label">NK தவில்:</td>
        <td class="val">${line(d.nkThavil)}</td>
      </tr>
      <tr>
        <td class="label" colspan="2">பூக்கொட்டுதல் (வெளியில் இருந்து கொண்டுவர முடியாது):</td>
        <td class="val" colspan="2">${line(d.flowerShower)}</td>
      </tr>
    </table>
    `
          : `
    <h2 class="section-title-center">${esc(eventTypeTamil)} விண்ணப்பப்படிவம்</h2>

    <div class="intro-rule">
      விழாவிற்கான முழுத்தொகையிலிருந்து 1/4 பகுதி முற்பணம் செலுத்த வேண்டும். 1/4 பங்கு முற்பணத்திலிருந்து 1/3 விழா இடைநிறுத்தும் பட்சத்தில் பணம் மீளதரப்படும். விழா இடைநிறுத்தும் காலப்பகுதியை ஒரு மாதத்திற்கு முன்னர் அறிவிக்க வேண்டும். விழா இடைநிறுத்தும் சூழ்நிலை ஆராயப்பட்ட பின் பணம் பெறும் திகதி அறிவிக்கப்படும்.
    </div>

    <table class="field-table">
      <tr>
        <td class="label">விண்ணப்பதாரியின் பெயர்:</td>
        <td class="val" colspan="3">${line(d.applicantName || customer?.fullName || booking.customerName)}</td>
      </tr>
      <tr>
        <td class="label">முகவரி:</td>
        <td class="val" colspan="3">${line(d.applicantAddress || customer?.address)}</td>
      </tr>
      <tr>
        <td class="label">தொலைபேசி இல (1):</td>
        <td class="val">${line(d.phone1 || customer?.phone1 || booking.contactInfo)}</td>
        <td class="label">தொலைபேசி இல (2):</td>
        <td class="val">${line(d.phone2 || customer?.phone2)}</td>
      </tr>
      <tr>
        <td class="label">நிகழ்ச்சியின் தன்மை:</td>
        <td class="val">${esc(eventTypeTamil)}</td>
        <td class="label">மண்டபம் (NK):</td>
        <td class="val"><span class="hall-box">${esc(booking.hall)}</span></td>
      </tr>
      ${
        isBirthday
          ? `
      <tr>
        <td class="label">பிறந்தநாள் கொண்டாடுபவர் பெயர்:</td>
        <td class="val">${line(d.birthdayPersonName)}</td>
        <td class="label">வயது:</td>
        <td class="val">${line(d.age)}</td>
      </tr>
      <tr>
        <td class="label">கேக் வெட்டு நேரம்:</td>
        <td class="val" colspan="3">${line(d.cakeCuttingTime)}</td>
      </tr>
      `
          : isSpecial
            ? `
      <tr>
        <td class="label">சிறப்பு நிகழ்வின் தலைப்பு:</td>
        <td class="val" colspan="3">${line(d.specialEventTitle)}</td>
      </tr>
      <tr>
        <td class="label">முதன்மை அமைப்பாளர் / நிறுவனம்:</td>
        <td class="val" colspan="3">${line(d.chiefHostName)}</td>
      </tr>
      `
            : `
      <tr>
        <td class="label">நிகழ்வின் பெயர்:</td>
        <td class="val" colspan="3">${line(d.customEventTitle)}</td>
      </tr>
      <tr>
        <td class="label">ஏற்பாட்டாளர் பெயர்:</td>
        <td class="val" colspan="3">${line(d.organizerName)}</td>
      </tr>
      `
      }
      <tr>
        <td class="label">நடைபெறும் திகதி:</td>
        <td class="val">${optDate(booking.eventDate)}</td>
        <td class="label">நிகழ்வு நேரம்:</td>
        <td class="val">${line(booking.eventTime)}</td>
      </tr>
      <tr>
        <td class="label">5Hours AC நேரம்:</td>
        <td class="val">${line(d.acHoursTime)}</td>
        <td class="label">மதிய போசனம் ஆரம்பிக்கும் நேரம்:</td>
        <td class="val">${line(d.lunchStartTime)}</td>
      </tr>
      <tr>
        <td class="label">விருந்தினர்களின் தொகை:</td>
        <td class="val" colspan="3">${booking.guestCount ? esc(booking.guestCount) : ""}</td>
      </tr>
    </table>

    <div class="policy-note">
      உங்களுக்கு வழங்கப்பட்ட 5 மணித்தியாலத்தினுள் மதிய போசனம் வழங்கப்படும். விழாவிற்காக மேலதிக நேரம் எடுக்கும் பட்சத்தில் உணவு வழங்கப்படமாட்டாது. மேலதிக நேரம் தேவைப்படும் பட்சத்தில் அலுவலகத்தில் பணம் செலுத்திய பின்னரே AC &amp; Light தொடர்ந்து பாவிக்க முடியும்.
      <br />
      <strong>விருந்தினர்களின் தொகை 5 நாட்களில் அறிவித்து மிகுதி பணமும் செலுத்த வேண்டும்.</strong>
    </div>
    `
    }
    ${
      isSinglePageEvent
        ? ""
        : `
    </div>
  </div>

  <!-- PAGE 2 -->
  <div class="page page-break">
    <div class="watermark">NK HALL</div>
    <div class="page-content">
    ${buildPageHeaderHtml(false)}
    `
    }
    <table class="field-table">
      ${
        isWedding || isPuberty
          ? `
      <tr>
        <td class="label" colspan="4" style="padding-bottom:2px;">மேலதிகமாக மணவறை கொண்டுவரின் பணம் செலுத்த வேண்டும்.</td>
      </tr>
      <tr>
        <td colspan="4" style="padding-top:4px; padding-left:140px;">
          : Natural <span class="sig-line" style="min-width:110px;">${d.externalManavaraiType === "Natural" ? "&#10003;" : "&nbsp;"}</span>
          &nbsp;&nbsp;&nbsp;&nbsp;
          Artificial <span class="sig-line" style="min-width:110px;">${d.externalManavaraiType === "Artificial" ? "&#10003;" : "&nbsp;"}</span>
        </td>
      </tr>
      <tr>
        <td class="label">மணவறை செய்பவரின் பெயர்:</td>
        <td class="val">${line(d.manavaraiMakerName)}</td>
        <td class="label">தொலைபேசி இல:</td>
        <td class="val">${line(d.manavaraiMakerPhone)}</td>
      </tr>
      <tr>
        <td class="label" colspan="4" style="padding-bottom:2px;">NK மணவறையில் அலங்காரம் செய்ய:</td>
      </tr>
      <tr>
        <td colspan="2" style="padding-top:4px; padding-left:28px;">
          Natural <span class="sig-line" style="min-width:80px;">${d.nkManavaraiDecorType === "Natural" ? "&#10003;" : "&nbsp;"}</span>
          &nbsp;&nbsp;&nbsp;
          Artificial <span class="sig-line" style="min-width:80px;">${d.nkManavaraiDecorType === "Artificial" ? "&#10003;" : "&nbsp;"}</span>
        </td>
        <td class="label">அலங்காரம் செய்பவர் TP:</td>
        <td class="val">${line(d.decoratorPhone)}</td>
      </tr>
      `
          : ""
      }
      <tr>
        <td class="label">வீடியோ பெயர்:</td>
        <td class="val">${line(d.videoName)}</td>
        <td class="label">தொலைபேசி இல:</td>
        <td class="val">${line(d.videoPhone)}</td>
      </tr>
    </table>

    <div class="policy-note">
      வீடியோ பதிவாளர்களுக்கு மண்டபத்தில் உள்ள நடைமுறைகளை நீங்கள் அறிவிக்க வேண்டும் (5 மணித்தியாலம் என்பதனைத் தெரியப்படுத்த வேண்டும்).
    </div>

    <div class="menu-box">
      <div><strong>விருந்தின் வகைகள்:</strong> ${line(d.feastMenu, "சன்குவிக்க், பூந்தி, கலைவாணி, பொன்னி, பருப்பு, குழம்பு, கத்தரிக்காய் பிரட்டல்கறி / கத்தரிக்காய் சட்னி, உருளைக்கிழங்கு, மரவள்ளி+பூசணிகறி, வல்லாரை / பொன்னாங்காணி")}</div>
      <div style="margin-top:5px;"><strong>சம்பல் வகை:</strong> ${line(d.sambalChoice, "அன்னாசி+வெங்காயம்+கெக்கிரிக்காய்+தக்காளி+ப.மிளகாய் / கரட் சம்பல் / தயிர் சம்பல் / வெங்காயம்+சோஸ்")}</div>
    </div>

    <table class="field-table">
      <tr>
        <td class="label">மேலதிக கறி:</td>
        <td class="val">${line(d.extraCurry)}</td>
        <td class="label">பன்னீர்:</td>
        <td class="val">${line(d.paneer)}</td>
      </tr>
      ${
        booking.specialRequirements
          ? `
      <tr>
        <td class="label">சிறப்பு தேவைகள்:</td>
        <td class="val" colspan="3">${esc(booking.specialRequirements)}</td>
      </tr>
      `
          : ""
      }
    </table>

    <div class="policy-note">
      தண்ணீர் போத்தல், ஐஸ்கிறீம் விருந்தினர் தொகைக்கு ஏற்ப சாப்பாட்டு நேரத்தில் வழங்கப்படும். மேலதிகம் தேவைப்படின் முழுப்பணம் செலுத்தும் போது தெரியப்படுத்த வேண்டும். பணம் செலுத்த வேண்டும் மேலதிகமாக கேட்கும் அனைத்திற்கும். வெளியில் இருந்து DJ, dance கொண்டுவரின் விழாவிற்கு 2 நாட்கள் முன் அறிவிக்க வேண்டும்.
    </div>

    <div class="ban-notice">
      ⊗ வெடி மினுங்கல், கலர்புகை மண்டபத்தினுள் பயன்படுத்துதல், மதுபானம், புகைத்தல் தடைசெய்யப்பட்டுள்ளது.
    </div>

    <p class="declaration">
      மேற்படி விபரங்கள் உண்மையானதென்பதை தெரிவிப்பதுடன், நிகழ்ச்சி ஆரம்பம் முதல் பூர்த்தி வரை மண்டபத்திற்கும், அதிலுள்ள பொருட்களுக்கும், சுற்றியுள்ள பிரதேசத்திற்கும் எந்த வித சேதமும் இன்றி பொறுப்பாக இருப்போம் என்பதை உறுதி செய்கிறோம்.
    </p>

    <div class="financial-box">
      <table class="field-table" style="margin-bottom:0;">
        <tr>
          <td class="label">மொத்தத் தொகை (LKR):</td>
          <td class="val"><strong>${booking.totalAmount ? formatCurrency(booking.totalAmount) : ""}</strong></td>
          <td class="label">Bill No:</td>
          <td class="val">${line(billNo)}</td>
        </tr>
        <tr>
          <td class="label">முற்பணம் (செலுத்தியது):</td>
          <td class="val"><strong>${booking.totalPaid ? formatCurrency(booking.totalPaid) : ""}</strong></td>
          <td class="label">மிகுதி பணம்:</td>
          <td class="val"><strong>${booking.remainingBalance ? formatCurrency(booking.remainingBalance) : ""}</strong></td>
        </tr>
      </table>
    </div>

    <div class="signature-row">
      <div>திகதி: <span class="sig-line">${formatDate(booking.bookingDate)}</span></div>
      <div>விண்ணப்பதாரியின் கையொப்பம்: <span class="sig-line"></span></div>
    </div>
    </div>
  </div>

  ${gurukkalPageHtml}
</body>
</html>`;
}

/**
 * Directly generates and downloads a multi-page A4 Unicode Tamil PDF file
 * without opening the browser print dialog.
 */
export async function downloadNKApplicationPDF(
  params: PrintNKFormParams
): Promise<void> {
  const html = buildNKApplicationDocumentHtml(params, true);

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = "820px";
  iframe.style.height = "1200px";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  try {
    const iframeDoc = iframe.contentDocument;
    if (!iframeDoc) {
      throw new Error("Unable to initialize PDF renderer.");
    }

    iframeDoc.open();
    iframeDoc.write(html);
    iframeDoc.close();

    // Wait for Noto Sans Tamil webfont & layout to settle
    await new Promise<void>((resolve) => {
      const done = () => setTimeout(resolve, 350);
      if (iframeDoc.fonts?.ready) {
        iframeDoc.fonts.ready.then(done).catch(done);
      } else {
        done();
      }
    });

    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import("html2canvas"),
      import("jspdf"),
    ]);

    const pageNodes = Array.from(
      iframeDoc.querySelectorAll<HTMLElement>(".page")
    );
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    for (let i = 0; i < pageNodes.length; i++) {
      const node = pageNodes[i];
      const canvas = await html2canvas(node, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        windowWidth: 794,
      });

      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      const imgProps = pdf.getImageProperties(imgData);
      const renderHeight = (imgProps.height * pageWidth) / imgProps.width;

      if (i > 0) pdf.addPage();
      pdf.addImage(
        imgData,
        "JPEG",
        0,
        0,
        pageWidth,
        Math.min(renderHeight, pageHeight)
      );
    }

    const safeId = (params.booking.id || "FORM").replace(/[^a-zA-Z0-9_-]/g, "");
    pdf.save(`NK-Function-Hall-${safeId}.pdf`);
  } finally {
    document.body.removeChild(iframe);
  }
}

/**
 * Handles both direct Print (mode: "print") and direct 1-click PDF Download (mode: "download").
 */
export function printNKApplicationForm(params: PrintNKFormParams): void {
  if (params.mode === "download") {
    void downloadNKApplicationPDF(params);
    return;
  }

  const html = buildNKApplicationDocumentHtml(params, false);
  const win = window.open("", "_blank", "width=950,height=850");
  if (!win) {
    window.alert("Pop-up blocked. Please allow pop-ups to print the form.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.addEventListener("load", () => {
    setTimeout(() => win.print(), 350);
  });
}
