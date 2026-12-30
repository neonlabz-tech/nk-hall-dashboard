import { isHinduWeddingEventType } from "@/config/event-forms";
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

/**
 * Opens a clean A4 printable / Save-as-PDF window matching the exact field order,
 * Tamil instructions, rules, and bottom financial summary of the official NK Function Hall forms.
 * - Page 1 & 2: Official NK என்.கே மண்டபம் Function Hall Application Form
 * - Page 3 (Hindu Wedding only): குருக்கள் கூட்டிவரின் கடைப்பிடிக்க வேண்டியவை
 */
export function printNKApplicationForm(params: {
  booking: Booking;
  customer: Customer | null;
  payments: PaymentRecord[];
  includeGurukkalPage?: boolean;
  mode?: "print" | "download";
}): void {
  const { booking, customer, payments, mode = "print" } = params;
  const d = booking.eventDetails || {};
  const isHindu = isHinduWeddingEventType(booking.eventType);
  const showGurukkal = params.includeGurukkalPage ?? isHindu;

  const firstPayment = payments[0];
  const billNo = d.billNo || firstPayment?.id || "";

  const eventTypeTamil =
    booking.eventType === "Hindu Wedding" || (booking.eventType as string) === "Tamil Wedding"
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

  const gurukkalPageHtml = showGurukkal
    ? `
    <div class="page page-break">
      <div class="header-box">
        <div class="header-top">
          <div>
            <div class="since">Since 1999</div>
            <div class="brand-main">NK FUNCTION HALL</div>
            <div class="tagline">Your Life Begins Here</div>
          </div>
          <div class="contact-right">
            <div>Office - 021 224 2422 | Viber only - 0750375754</div>
            <div>Hotline - 0770366300 | E-mail - nkfunctionhall@gmail.com</div>
            <div>Facebook - Nk function hall</div>
          </div>
        </div>
      </div>

      <h2 class="section-title-center">குருக்கள் கூட்டிவரின் கடைப்பிடிக்க வேண்டியவை</h2>

      <div class="rule-block">
        <p class="rule-heading">☞ மண்டபத்தில் தரப்படும் பொருட்கள்:</p>
        <ul class="bullet-list">
          <li>அரசாணி (முள்முருக்கந்தடி)</li>
          <li>அம்மி</li>
          <li>சிறியது - 2, பெரியது - 9 கும்பம் வைக்கும் மரப்பெட்டி மட்டும் தரப்படும்.</li>
          <li>ஓமகுண்டம்:
            <ul>
              <li>✓ நெய்தீபம் ஏற்றுதல் நன்று.</li>
              <li>✓ சமுத்துக்கட்டைகள் பாவித்து ஓமம் வளர்ப்பின் புகை அதிகமாக வரும் சமுத்தை முற்றாகத் தவிர்த்துப் பயன்படுத்துதல் நன்று.</li>
              <li>✓ ஓமகுண்டத்தை குறுகியநேரம் பாவிப்பது நன்று.</li>
            </ul>
          </li>
        </ul>
        <p class="note-text"><strong>குறிப்பு:</strong> இக்காரணங்கள் உங்கள் நன்மைக்காகவே கூறப்படுகின்றது. AC hall என்பதனால் புகை வெளியேறாத பட்சத்தில் புகைப்படங்கள், வீடியோக்களோ எடுக்க முடியாது. அதனால் உங்கள் அசௌகரியங்களைத் தவிர்ப்பதற்காகக் கூறப்படுகின்றது.</p>
      </div>

      <div class="rule-block">
        <p class="rule-heading">☞ கொண்டுவரவேண்டிய பொருட்கள்:</p>
        <ul class="bullet-list">
          <li>கற்கண்டு + பொட்டுக்கடலை</li>
          <li>அறுகரிசி</li>
          <li>செம்புகள், தட்டுக்கள், கத்தி, குத்துவிளக்குகள், காமாட்சிவிளக்கு, பலகைக்கட்டை, மோதிரப்பானை, தானத்திற்குரிய தட்டுக்கள், வாழைப்பழதிரி தட்டு உற்பட நிகழ்விற்குத் தேவையான பொருட்கள் அனைத்தும் கொண்டுவரப்படவேண்டும். கொண்டுவராத பட்சத்தில் மண்டப ஊழியர்களுக்கு இடையூறு விளைவிக்கவேண்டாம்.</li>
          <li>நிகழ்விற்குத் தேவையான அனைத்துப் பொருட்களையும் கொண்டுவந்து எடுத்துச்செல்லும்போது சரிபார்த்து எடுத்துச்செல்லுங்கள்.</li>
          <li>உங்கள் பொருட்களுக்கு நீங்களே பொறுப்பு. உங்கள் பொருட்கள் காணவில்லை எனில் நிர்வாகம் பொறுப்பேற்க மாட்டாது.</li>
        </ul>
        <p class="note-text"><strong>குறிப்பு:</strong> திருமண வைபவத்தில் பாவிக்கப்படும் பொருட்கள் (அம்மி, அரசாணி, ஓமகுண்டம், குத்துவிளக்குகள், கும்பம் வைத்த பெட்டிகள், தட்டுக்கள்) அனைத்துப் பொருட்களையும் வீடியோ எடுப்பதற்குத் தடையாக இருப்பதனால் அனைத்தையும் சம்பந்தப்பட்ட குருக்கள் அல்லது உதவியாளர் அல்லது விழாவிற்குப் பொறுப்பானவர் அகற்றுதல் வேண்டும். மண்டப ஊழியர்களை அழைக்க வேண்டாம்.</p>
      </div>

      <div class="rule-block">
        <ul class="bullet-list">
          <li>தங்களின் ஒழுங்குகள் அனைத்தும் முதல் நாள் இரவு 8.00 PM மணிக்கு முன்னரே அல்லது நிகழ்வு அன்று காலை 6.00 AM மணிக்குப் பிறகே தான் ஒழுங்குபடுத்த முடியும்.</li>
          <li>நிகழ்விற்குத் தேவையான அனைத்துப் பொருட்களையும் முதல் நாள் கொண்டுவந்து வைப்பின் இரவு 7.00 PM மணிக்கு முன்னரே கொண்டுவந்து வைக்கவும். நேரம் தாழ்த்தி வந்து இடையூறு விளைவிக்க வேண்டாம்.</li>
        </ul>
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
        <div>திகதி: <span class="sig-line">${formatDate(booking.bookingDate)}</span></div>
        <div>விண்ணப்பதாரியின் கையொப்பம்: <span class="sig-line"></span></div>
      </div>
    </div>
    `
    : "";

  const html = `<!DOCTYPE html>
<html lang="ta">
<head>
  <meta charset="UTF-8" />
  <title>NK Function Hall - ${esc(booking.id)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      background: #eef1f5;
      color: #111827;
      font-family: 'Noto Sans Tamil', 'Latha', sans-serif;
      font-size: 12px;
      line-height: 1.55;
    }
    .toolbar {
      max-width: 210mm;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      background: #0F2942;
      color: #fff;
      border: none;
      padding: 9px 16px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-outline {
      background: #fff;
      color: #0F2942;
      border: 1px solid #cbd5e1;
    }
    .page {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto 16px;
      background: #fff;
      padding: 14mm 16mm;
      border: 1px solid #cbd5e1;
      box-shadow: 0 2px 12px rgba(0,0,0,0.06);
    }
    .page-break { page-break-before: always; }
    .header-box {
      border: 1.5px solid #0F2942;
      padding: 10px 14px;
      margin-bottom: 10px;
    }
    .header-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .brand-main {
      font-size: 20px;
      font-weight: 700;
      color: #0F2942;
      letter-spacing: 0.4px;
    }
    .brand-ta {
      font-size: 15px;
      font-weight: 700;
      color: #0F2942;
    }
    .since { font-size: 10px; color: #64748b; }
    .tagline { font-size: 11px; color: #8d6b20; font-style: italic; }
    .app-no {
      border: 1px solid #0F2942;
      padding: 4px 10px;
      font-weight: 700;
      font-size: 12px;
      white-space: nowrap;
    }
    .contact-right {
      text-align: right;
      font-size: 10px;
      color: #334155;
      line-height: 1.45;
    }
    .intro-rule {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      padding: 8px 10px;
      font-size: 11px;
      margin-bottom: 10px;
    }
    .field-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
    }
    .field-table td {
      padding: 5px 6px;
      vertical-align: bottom;
      font-size: 11.5px;
    }
    .field-table td.label {
      font-weight: 600;
      white-space: nowrap;
      width: 24%;
      color: #0F2942;
    }
    .field-table td.val {
      border-bottom: 1px dotted #64748b;
      min-width: 24%;
    }
    .hall-box {
      display: inline-block;
      border: 1.5px solid #0F2942;
      padding: 1px 10px;
      font-weight: 700;
      color: #0F2942;
    }
    .policy-note {
      margin: 8px 0;
      padding: 7px 10px;
      background: #fafafa;
      border-left: 3px solid #0F2942;
      font-size: 11px;
    }
    .ban-notice {
      margin: 10px 0;
      padding: 8px 10px;
      border: 1px solid #dc2626;
      background: #fef2f2;
      color: #991b1b;
      font-weight: 600;
      font-size: 11px;
    }
    .menu-box {
      border: 1px solid #cbd5e1;
      padding: 8px 10px;
      margin: 8px 0;
      font-size: 11px;
    }
    .declaration {
      margin-top: 12px;
      font-size: 11px;
      text-align: justify;
    }
    .financial-box {
      margin-top: 14px;
      border: 1.5px solid #0F2942;
      padding: 10px 12px;
    }
    .signature-row {
      margin-top: 56px;
      padding-top: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 11.5px;
      font-weight: 600;
    }
    .sig-line {
      display: inline-block;
      min-width: 150px;
      border-bottom: 1px dotted #334155;
      padding: 0 6px;
      text-align: center;
    }
    .section-title-center {
      text-align: center;
      font-size: 14px;
      font-weight: 700;
      text-decoration: underline;
      margin: 10px 0 12px;
      color: #0F2942;
    }
    .sub-heading {
      font-size: 12.5px;
      font-weight: 700;
      color: #0F2942;
      margin: 12px 0 6px;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 3px;
    }
    .rule-block { margin-bottom: 10px; font-size: 11px; }
    .rule-heading { font-weight: 700; margin: 0 0 4px; color: #0F2942; }
    .bullet-list { margin: 0 0 6px 18px; padding: 0; }
    .bullet-list li { margin-bottom: 3px; }
    .note-text { margin: 4px 0; font-size: 10.5px; color: #334155; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .page { margin: 0; border: none; box-shadow: none; width: auto; min-height: auto; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-outline" onclick="window.close()">Close</button>
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>

  <!-- PAGE 1: Official NK Function Hall Application Form (Exact Order) -->
  <div class="page">
    <div class="header-box">
      <div class="header-top">
        <div>
          <div class="brand-ta">NK என்.கே மண்டபம்</div>
          <div class="brand-main">NK Function Hall</div>
        </div>
        <div class="app-no">விண்ணப்ப இல: ${esc(booking.id)}</div>
      </div>
    </div>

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
        <td class="val">${formatDate(booking.eventDate)}</td>
        <td class="label">நிகழ்வு நேரம்:</td>
        <td class="val">${esc(booking.eventTime)}</td>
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
        <td class="val">${esc(booking.guestCount)}</td>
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
        <td class="label">பூக்கொட்டுதல் (வெளியில் இருந்து கொண்டுவர முடியாது):</td>
        <td class="val" colspan="3">${line(d.flowerShower)}</td>
      </tr>
    </table>
  </div>

  <!-- PAGE 2: Stage, Decor, Video, Feast, Rules, Financial Summary at Bottom -->
  <div class="page page-break">
    <table class="field-table">
      <tr>
        <td class="label">மேலதிகமாக மணவறை கொண்டுவரின்:</td>
        <td class="val" colspan="3">${line(d.externalManavaraiType, "Natural / Artificial")} (பணம் செலுத்த வேண்டும்)</td>
      </tr>
      <tr>
        <td class="label">மணவறை செய்பவரின் பெயர்:</td>
        <td class="val">${line(d.manavaraiMakerName)}</td>
        <td class="label">தொலைபேசி இல:</td>
        <td class="val">${line(d.manavaraiMakerPhone)}</td>
      </tr>
      <tr>
        <td class="label">NK மணவறையில் அலங்காரம் செய்ய:</td>
        <td class="val">${line(d.nkManavaraiDecorType, "Natural / Artificial")}</td>
        <td class="label">அலங்காரம் செய்பவர் TP:</td>
        <td class="val">${line(d.decoratorPhone)}</td>
      </tr>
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

    <!-- Financial Summary at the Bottom (Exact Form Order) -->
    <div class="financial-box">
      <table class="field-table" style="margin-bottom:0;">
        <tr>
          <td class="label">மொத்தத் தொகை (LKR):</td>
          <td class="val"><strong>${formatCurrency(booking.totalAmount)}</strong></td>
          <td class="label">Bill No:</td>
          <td class="val">${line(billNo, "-")}</td>
        </tr>
        <tr>
          <td class="label">முற்பணம் (செலுத்தியது):</td>
          <td class="val"><strong>${formatCurrency(booking.totalPaid)}</strong></td>
          <td class="label">மிகுதி பணம்:</td>
          <td class="val"><strong>${formatCurrency(booking.remainingBalance)}</strong></td>
        </tr>
      </table>
    </div>

    <div class="signature-row">
      <div>திகதி: <span class="sig-line">${formatDate(booking.bookingDate)}</span></div>
      <div>விண்ணப்பதாரியின் கையொப்பம்: <span class="sig-line"></span></div>
    </div>
  </div>

  ${gurukkalPageHtml}
</body>
</html>`;

  const win = window.open("", "_blank", "width=950,height=850");
  if (!win) {
    window.alert("Pop-up blocked. Please allow pop-ups to print or save the PDF form.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  if (mode === "print") {
    win.addEventListener("load", () => {
      setTimeout(() => win.print(), 350);
    });
  }
}
