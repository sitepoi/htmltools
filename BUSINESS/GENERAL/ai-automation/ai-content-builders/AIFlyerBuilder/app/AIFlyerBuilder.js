/* js build 2026-12-21-03 */
/* ── AI Flyer Builder ──
   Chat-driven flyer studio for WhatsApp, social media and print.
   The user picks a target format, describes the flyer in chat, and the AI
   returns a structured flyer spec that this tool renders into a pixel-exact
   HTML/CSS flyer. Exports: print-ready PDF (tool.requestExportPdf), PNG
   (SVG foreignObject -> canvas) and standalone HTML with clickable links.
   Shared workspace: the CMS shares memory, photos and previous flyers between
   objects in the same folder or application through tool.requestSharedData
   (no helper object types). Saved versions and named alternatives let users
   preserve, restore and compare several designs for the same flyer.
   Built for the UniconHub CMS html-tool system.
────────────────────────────────────────── */

var TOOL_BUILD = '2026-12-21-03';
console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' ...');

var SESSION_TYPE = 'ai-chat-sessions-uniconbaseapps';
var FOLDER_FLYER_SUMMARY_MAX = 24;
var FOLDER_IMAGE_LIST_MAX = 24;
var DB_VERSION = 1;
var HISTORY_MAX = 8;
var SAVED_VERSION_MAX = 12;
var ALTERNATIVE_MAX = 6;
var SESSION_MESSAGE_SOFT_LIMIT = 500;
var EXPORT_IMAGE_MAX_BYTES = 6000000;
var REFERENCE_ACCEPT = 'image/*,application/pdf,.pdf';
var REFERENCE_MAX_UPLOAD_BYTES = 30 * 1024 * 1024;
var REFERENCE_VISION_MAX_SIDE = 1800;
var REFERENCE_VISION_MAX_BYTES = 3800000;
var REFERENCE_THUMB_MAX_SIDE = 320;
var REFERENCE_ANALYSIS_MAX_CHARS = 7000;
var IMAGE_LIBRARY_PAGE_SIZE = 12;
var IMAGE_LIBRARY_SOURCES = [
	{ id: 'commons', name: 'Wikimedia Commons', shortName: 'Wikimedia', hint: 'Free-license photos from Wikimedia Commons' },
	{ id: 'openverse', name: 'Openverse', shortName: 'Openverse', hint: 'CC and public-domain images from Openverse' }
];
var IMAGE_LIBRARY_RELAY_HOSTS = 'commons.wikimedia.org, upload.wikimedia.org (Wikimedia Commons) and api.openverse.org (Openverse)';

/* ══ Target formats ══
   w/h are CSS pixels at 96 dpi (A4 = 794x1123 px = 210x297 mm).
   Every design uses --u = 1% of the flyer width, so one layout scales exactly. */
var FORMATS = [
	{ id: 'whatsapp-status', name: 'WhatsApp Status', hint: '9:16 · 1080 × 1920', w: 1080, h: 1920, kind: 'screen', wordBudget: 60,
		guidance: 'Full-screen vertical story, read on a phone at full width. The platform draws its own interface over the top and bottom, so the layout already keeps a large safe margin - never add extra spacing. Use 20-35 words: one huge headline (3-6 words), a short subline, 2-3 brief facts and one call to action. Every line must stay large enough to read on a phone - cut words, not font size.' },
	{ id: 'instagram-post', name: 'Instagram post', hint: '1:1 · 1080 × 1080', w: 1080, h: 1080, kind: 'screen', wordBudget: 60,
		guidance: 'Square feed image, often seen at a third of the screen width. The headline must stay readable as a thumbnail: one hook, up to 2-3 short points or 2 facts, one CTA. Keep every text line large - drop extra fields instead of shrinking fonts.' },
	{ id: 'instagram-portrait', name: 'Instagram portrait', hint: '4:5 · 1080 × 1350', w: 1080, h: 1350, kind: 'screen', wordBudget: 75,
		guidance: '4:5 portrait feed image - the largest footprint in the feed. Room for a headline, a short subline, up to 3 short points and 2 facts. Keep the copy concise so every line stays large and readable on a phone.' },
	{ id: 'facebook-post', name: 'Facebook post', hint: '1.91:1 · 1200 × 630', w: 1200, h: 630, kind: 'screen', wordBudget: 40,
		guidance: 'Wide 1.91:1 link banner, read on a phone at full width. The text sits on the left and an optional photo fills the right side automatically. Large type only: max 6-word headline, max 3 very short points or 2 facts, one CTA. Around 20-30 words.' },
	{ id: 'linkedin-post', name: 'LinkedIn post', hint: '1.91:1 · 1200 × 627', w: 1200, h: 627, kind: 'screen', wordBudget: 40,
		guidance: 'Wide 1.91:1 professional banner, read on a phone at full width. Clear benefit, credible tone, no hype; text on the left and an optional photo on the right. Large type only: max 6-word headline, max 3 very short points or 2 facts, one CTA.' },
	{ id: 'x-post', name: 'X / Twitter post', hint: '16:9 · 1600 × 900', w: 1600, h: 900, kind: 'screen', wordBudget: 40,
		guidance: '16:9 timeline image, shown small on mobile. Bold short headline (max 6 words), at most 2 facts, one CTA. Around 20-30 words and large readable type.' },
	{ id: 'a4-poster', name: 'A4 poster', hint: '210 × 297 mm · print', w: 794, h: 1123, kind: 'print', pageSize: '210mm 297mm', pw: 210, ph: 297, wordBudget: 130,
		guidance: 'A4 printed poster (210 x 297 mm), read from 1-3 metres away: big headline, fewer words than a page. Up to 90-100 words, all contact details and a footer are welcome.' },
	{ id: 'a5-flyer', name: 'A5 flyer', hint: '148 × 210 mm · print', w: 559, h: 794, kind: 'print', pageSize: '148mm 210mm', pw: 148, ph: 210, wordBudget: 100,
		guidance: 'A5 printed flyer (148 x 210 mm) handed to people at close range. Hero headline, up to 3 points, facts, contacts. Around 60-80 words.' },
	{ id: 'a4-landscape', name: 'A4 landscape', hint: '297 × 210 mm · print', w: 1123, h: 794, kind: 'print', pageSize: '297mm 210mm', pw: 297, ph: 210, wordBudget: 80,
		guidance: 'A4 landscape (297 x 210 mm) for notice boards and screens: wide banner layout. 45-60 words, large clear type.' }
];

/* ══ Flyer templates (the AI chooses one; the renderer does the rest) ══ */
var TEMPLATES = [
	{ id: 'bold', name: 'Bold hero', hint: 'Sales & offers', guide: 'Accent hero block, huge heavy headline, giant price. Best for sales, offers, discounts, product launches and bold announcements.' },
	{ id: 'split', name: 'Split band', hint: 'Events & classes', guide: 'Colour band across the top with the headline and a framed photo below. Best for events, workshops, classes and services.' },
	{ id: 'editorial', name: 'Editorial', hint: 'Formal & cultural', guide: 'Elegant centred serif headline with fine rules. Best for professional services, cultural events, recruitment and formal announcements.' },
	{ id: 'ticket', name: 'Ticket', hint: 'Ticketed events', guide: 'Big price/offer stub and dashed detail boxes. Best for shows, classes, festivals, ticketed events and anything date-driven.' },
	{ id: 'photo', name: 'Photo', hint: 'Photo-led venues', guide: 'Full-bleed photo with a dark gradient and white type. Best for restaurants, venues, salons, real estate and travel - only when a photo is available.' },
	{ id: 'notice', name: 'Notice', hint: 'Community & schools', guide: 'Clean institutional layout with a slim accent bar and a fact table. Best for community notices, schools, non-profits, hiring and public information.' },
	{ id: 'agenda', name: 'Agenda', hint: 'Programmes & schedules', guide: 'Numbered programme rows beside an accent bar. Best for courses, schedules, multi-session programmes and step lists.' },
	{ id: 'magazine', name: 'Magazine', hint: 'Editorial feature', guide: 'Magazine-style feature with serif headline, ink rules, two-column points and a compact offer. Best for interviews, features, cultural events, menus and premium services.' },
	{ id: 'poster', name: 'Framed poster', hint: 'Centred poster', guide: 'Framed centre-aligned poster with a border, mirrored facts and a centred price block. Best for exhibitions, concerts, sales and bold announcements.' },
	{ id: 'sidebar', name: 'Sidebar', hint: 'Colour spine', guide: 'Colour spine down the left with a condensed headline and structured content. Best for programmes, classes, hiring and modern services.' },
	{ id: 'brutal', name: 'Brutal', hint: 'Loud graphic blocks', guide: 'Hard-edged boxes with thick borders, heavy display type and offset shadows. Best for street events, sales, music, gyms and youth offers.' },
	{ id: 'spotlight', name: 'Spotlight', hint: 'Centred glow', guide: 'Centred spotlight composition with a radial glow, rounded photo and pill CTA. Best for ceremonies, showcases, wellness, beauty and elegant launches.' },
	{ id: 'bento', name: 'Bento cards', hint: 'Modular cards', guide: 'Modular card layout with a framed lead hero, card-style facts, a soft offer panel and an accent CTA. Best for workshops, product launches, menus and modern services.' },
	{ id: 'diagonal', name: 'Diagonal split', hint: 'Angled accent', guide: 'Angled accent slab behind an offset headline, two-column fact cards, shadowed photo and pill CTA. Best for sales, fitness, festivals and energetic promos.' },
	{ id: 'gallery', name: 'Gallery frame', hint: 'Elegant matting', guide: 'Gallery-style framed composition with centred serif headline, matted photo, fine rules and an outlined CTA. Best for exhibitions, weddings, boutique venues and cultural events.' },
	{ id: 'newspaper', name: 'Broadsheet', hint: 'Editorial columns', guide: 'Newspaper broadsheet layout with heavy top rule, serif headline, two-column points and ruled fact columns. Best for announcements, civic notices, editorial features and programmes.' },
	{ id: 'ribbon', name: 'Ribbon banner', hint: 'Top ribbon', guide: 'Bold accent ribbon carrying the headline, pill facts, a contrasting offer block and a centred dark CTA. Best for offers, classes, community events and announcements.' },
	{ id: 'luxe', name: 'Luxe minimal', hint: 'Premium whitespace', guide: 'Quiet luxury skin with elegant serif headline, hairline rules, spacious fact rows and an outlined CTA. Best for premium dining, private services, real estate and galas.' },
	{ id: 'sticker', name: 'Sticker pop', hint: 'Playful badges', guide: 'Playful sticker-style layout with dashed hero frame, rotated badge, rounded photo, pill facts and a chunky pill CTA. Best for youth events, markets, food pop-ups and casual classes.' },
	{ id: 'band', name: 'Band stack', hint: 'Alternating bands', guide: 'Alternating colour bands with a soft hero panel, ruled middle section, card facts, accent offer band and soft footer band. Best for schedules, workshops, sports and recruitment.' }
];

/* ══ Colour palettes (values must match the .pal-* rules in FLYER_CSS) ══ */
var PALETTES = {
	sunrise: { name: 'Sunrise', use: 'warm cream + orange + teal. Friendly, food, community, family.', bg: '#FFF8EF', ink: '#1F1300', muted: '#7A5C3E', accent: '#EA580C', onAccent: '#FFFFFF', accent2: '#0F766E', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#FFE8D1', line: '#F1D5B8', deep: '#7C2D12' },
	ocean: { name: 'Ocean', use: 'light blue + deep blue + amber. Clean, professional, health, travel.', bg: '#F0F8FF', ink: '#0B2540', muted: '#4C6B8A', accent: '#0369A1', onAccent: '#FFFFFF', accent2: '#F59E0B', onAccent2: '#1A1300', panel: '#FFFFFF', soft: '#DCEFFF', line: '#C2DFF5', deep: '#0C4A6E' },
	forest: { name: 'Forest', use: 'soft green + deep green + amber. Outdoors, wellness, eco, education.', bg: '#F2FBF4', ink: '#0F2A1A', muted: '#4B6B58', accent: '#15803D', onAccent: '#FFFFFF', accent2: '#D97706', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#DCF5E3', line: '#BFE5CC', deep: '#14532D' },
	berry: { name: 'Berry', use: 'soft pink + magenta + violet. Beauty, wellness, boutique, creative.', bg: '#FDF3F8', ink: '#3A0C29', muted: '#7A4A65', accent: '#BE185D', onAccent: '#FFFFFF', accent2: '#7C3AED', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#FBE0EE', line: '#F3C4DC', deep: '#831843' },
	coral: { name: 'Coral', use: 'soft rose + red + amber. Bold sales, food, fitness, energetic.', bg: '#FFF4F2', ink: '#3B0D0C', muted: '#7E4B47', accent: '#E11D48', onAccent: '#FFFFFF', accent2: '#F59E0B', onAccent2: '#1A1300', panel: '#FFFFFF', soft: '#FFE1E0', line: '#F8C4C2', deep: '#881337' },
	violet: { name: 'Violet', use: 'light lavender + violet + pink. Events, tech, creative, nightlife.', bg: '#F6F3FF', ink: '#1F1B4B', muted: '#5B5680', accent: '#6D28D9', onAccent: '#FFFFFF', accent2: '#EC4899', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#EBE4FF', line: '#D6C9F7', deep: '#4C1D95' },
	midnight: { name: 'Midnight', use: 'dark navy + sky blue + amber. Premium, tech, late events, gyms.', bg: '#0B1220', ink: '#F8FAFC', muted: '#A3B3C9', accent: '#38BDF8', onAccent: '#06121F', accent2: '#FBBF24', onAccent2: '#111111', panel: '#182238', soft: '#15263B', line: '#2A3A55', deep: '#020617' },
	gold: { name: 'Gold', use: 'near-black + gold + orange. Luxury, dining, premium events.', bg: '#16120B', ink: '#FBF3DD', muted: '#C7B58A', accent: '#EAB308', onAccent: '#1A1404', accent2: '#FB923C', onAccent2: '#1A1404', panel: '#221C11', soft: '#2A2312', line: '#3B3220', deep: '#0C0905' },
	mono: { name: 'Mono', use: 'off-white + black + red. Minimal, editorial, professional, urgent.', bg: '#FAFAF9', ink: '#18181B', muted: '#5F5F68', accent: '#18181B', onAccent: '#FFFFFF', accent2: '#DC2626', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#EFEFEE', line: '#DDDDDA', deep: '#09090B' }
};
var TEMPLATE_IDS = TEMPLATES.map(function (t) { return t.id; });
var BLOCK_LAYOUTS = [
	{ id: 'auto', name: 'Auto flow', guide: 'Blocks flow in reading order as one plain column; use only when no composition fits.' },
	{ id: 'stack', name: 'Editorial stack', guide: 'One strong column with deliberate vertical rhythm; finish with varied block styles and mixed alignment for an editorial poster.' },
	{ id: 'bento', name: 'Bento grid', guide: '12-column card mosaic: wide hero beside the image, card points/list, compact facts/offer/CTA tiles. Modern, lively and structured.' },
	{ id: 'split', name: 'Split feature', guide: 'Hero spans the top, then two-column pairs: image with points, facts with offer, CTA with contact. Clean and balanced.' },
	{ id: 'mirror', name: 'Mirrored split', guide: 'Like Split feature but pairs flow right-to-left for a reversed, less predictable composition.' },
	{ id: 'sidebar-left', name: 'Left rail', guide: 'Narrow left rail for facts, offer, CTA and contact; wide main column for hero, image, points, tables and list.' },
	{ id: 'sidebar-right', name: 'Right rail', guide: 'Wide main column on the left; facts, offer, CTA and contact form a narrow right rail.' },
	{ id: 'magazine', name: 'Magazine spread', guide: 'Full-width hero, image and points side by side, a full-width facts band, then offer/CTA/contact tiles. Editorial and feature-led.' },
	{ id: 'poster', name: 'Poster composition', guide: 'Centred poster staging: centred hero, framed image, ruled facts, banded offer and a full-width accent CTA.' },
	{ id: 'ticket', name: 'Ticket grid', guide: 'Hero and offer share the top row, facts and contact pair below, tables and CTA span the width. For events, classes and ticketed offers.' },
	{ id: 'mosaic', name: 'Mosaic cards', guide: 'Two-column mosaic of content cards under a full-width hero; images and wide data blocks span both columns.' },
	{ id: 'ribbon', name: 'Ribbon banner', guide: 'Full-width accent hero ribbon, points/list in two columns, facts band, then offer and CTA pair. Bold announcement energy.' },
	{ id: 'frame', name: 'Framed gallery', guide: 'Inset border frame around a two-column hero plus image composition, then paired points/facts/offer/CTA tiles. Elegant and structured.' },
	{ id: 'diagonal', name: 'Diagonal energy', guide: 'Diagonal accent slab behind asymmetric spans: hero 9 cols, image 8 cols, alternating 5-7 col blocks. Dynamic and youthful.' },
	{ id: 'stagger', name: 'Staggered spans', guide: 'Uneven spans (hero 10, image 7, points 6, facts/offer 5, CTA 7) pack into an organic asymmetric grid. Best on tall and ultra formats.' },
	{ id: 'columns', name: 'Three-column editorial', guide: 'Full-width hero, then content blocks in three narrow columns; tables and CTA span the full width. Great for programmes, menus and multi-item briefs.' },
	{ id: 'layered', name: 'Layered offsets', guide: 'Asymmetric spans with offset shadows on the image and content cards. Modern, premium and dimensional.' },
	{ id: 'spotlight', name: 'Spotlight centre', guide: 'Centred radial glow, centred hero, circular photo, centred facts and a pill CTA with quiet support text. Gala and wellness briefs.' },
	{ id: 'corner', name: 'Corner poster', guide: 'Wide hero on the left with the offer in the top-right corner, then asymmetric points/facts/CTA rows. Graphic and confident.' },
	{ id: 'banner', name: 'Banner rows', guide: 'Full-width hero with headline left and subline right, image strip, paired points/offer/CTA rows and a full-width footer band.' },
	{ id: 'minimal', name: 'Minimal lines', guide: 'Quiet editorial spacing with a top rule, offset points and facts, right-aligned offer and a line-drawn CTA. Premium and restrained.' }
];
var BLOCK_LAYOUT_IDS = BLOCK_LAYOUTS.map(function (layout) { return layout.id; });
var PALETTE_IDS = Object.keys(PALETTES);

/* ══ Design dictionary: visual modifiers + composable blocks (rich JSON) ══ */
var DESIGN_FONTS = [
	{ id: 'auto', name: 'Auto', use: 'template default' },
	{ id: 'condensed', name: 'Condensed bold', use: 'tall narrow poster type: sports, sales, events' },
	{ id: 'serif', name: 'Classic serif', use: 'Georgia editorial: formal, cultural, food' },
	{ id: 'elegant', name: 'Elegant serif', use: 'Palatino luxury: premium, weddings, dining' },
	{ id: 'display', name: 'Heavy display', use: 'Impact statement: bold promos, nightlife' },
	{ id: 'mono', name: 'Mono tech', use: 'monospace: tech, notices, workshops' }
];
var DESIGN_BGS = [
	{ id: 'plain', name: 'Plain', use: 'clean solid palette background' },
	{ id: 'soft', name: 'Soft glow', use: 'two soft radial washes' },
	{ id: 'gradient', name: 'Soft gradient', use: 'diagonal soft tint gradient' },
	{ id: 'dots', name: 'Dots', use: 'small line-coloured dot pattern' },
	{ id: 'grid', name: 'Grid', use: 'fine graph-paper grid' },
	{ id: 'stripes', name: 'Stripes', use: 'diagonal soft stripes' },
	{ id: 'split', name: 'Split panel', use: 'diagonal soft panel across one side' }
];
var DESIGN_DECORS = [
	{ id: 'orbs', name: 'Soft orbs', use: 'classic soft circles in the corners' },
	{ id: 'none', name: 'None', use: 'clean canvas, no decoration' },
	{ id: 'rings', name: 'Outline rings', use: 'accent outline circles' },
	{ id: 'confetti', name: 'Confetti', use: 'scattered accent dots along the top' },
	{ id: 'waves', name: 'Wave rings', use: 'large soft rings from the bottom' },
	{ id: 'arch', name: 'Arch', use: 'tall soft arch behind the content' }
];
var DESIGN_RADII = ['sharp', 'soft', 'round'];
var DESIGN_IMAGE_STYLES = ['rounded', 'arch', 'circle', 'square', 'polaroid'];
var DESIGN_DEFAULT = { font: 'auto', bg: 'plain', decor: 'orbs', radius: 'soft', imageStyle: 'rounded' };
var BLOCK_TYPES = ['hero', 'image', 'points', 'list', 'table', 'timetable', 'facts', 'offer', 'cta', 'contact', 'schedule', 'menu', 'quote', 'divider', 'footer'];
var BLOCK_GUIDE = [
	'- hero (required, exactly one): headline (max 44 chars, required), highlight (exact phrase in headline), subheadline, kicker, badge; style plain|band|boxed|underline|stack; align left|center|right',
	'- image (max one, needs a real URL): url, alt, caption; style rounded|arch|circle|square|polaroid|bleed; size small|medium|large',
	'- points: items [up to 5 strings, each max 56 chars]; style bullets|checks|numbers|pills|cards|grid|two-col',
	'- list: title, items [up to 6 objects {text, note} or strings]; style bullets|checks|numbers|two-col|cards; use when items need a secondary note or a two-column list',
	'- table: title, columns [2-5 header strings, max 24 chars], rows [up to 10 arrays of cell strings matching the columns, each max 36 chars]; style striped|lined|boxed|cards; use for prices, classes, comparisons and multi-column data. Never invent rows',
	'- timetable: title, cornerLabel, columns [2-5 day or room headers, max 20 chars], slots [up to 8 objects {time, cells:[strings matching columns]}]; style grid|striped|cards; use for a grid of time rows x day or room columns. For a single-column programme use schedule instead',
	'- facts: items [up to 4 objects {label, value}]; style rows|chips|grid|cells',
	'- offer: label, value, note; style plain|ribbon|ticket|stamp|banner|circle; align left|center|right',
	'- cta (max one): label, detail, url; style bar|pill|outline|box|split',
	'- contact: items [up to 4 objects {label, value}]; style inline|rows|pills|grid',
	'- schedule: title, items [up to 5 objects {time, label, note}]; style rows|timeline|cards',
	'- menu: title, items [up to 6 objects {name, detail, price}]; style list|cards|two-col',
	'- quote: text, by; style plain|bar|boxed',
	'- divider: style line|dots|thick|accent|space',
	'- footer: text; style plain|band|line'
];

/* Bounded style variants per block type (also used by the style inspector and AI overrides). */
var BLOCK_STYLE_OPTIONS = {
	hero: ['plain', 'band', 'boxed', 'underline', 'stack'],
	image: ['rounded', 'arch', 'circle', 'square', 'polaroid', 'bleed'],
	points: ['bullets', 'checks', 'numbers', 'pills', 'cards', 'grid', 'two-col'],
	list: ['bullets', 'checks', 'numbers', 'two-col', 'cards'],
	table: ['striped', 'lined', 'boxed', 'cards'],
	timetable: ['grid', 'striped', 'cards'],
	facts: ['rows', 'chips', 'grid', 'cells'],
	offer: ['plain', 'ribbon', 'ticket', 'stamp', 'banner', 'circle'],
	cta: ['bar', 'pill', 'outline', 'box', 'split'],
	contact: ['inline', 'rows', 'pills', 'grid'],
	schedule: ['rows', 'timeline', 'cards'],
	menu: ['list', 'cards', 'two-col'],
	quote: ['plain', 'bar', 'boxed'],
	divider: ['line', 'dots', 'thick', 'accent', 'space'],
	footer: ['plain', 'band', 'line']
};
var BLOCK_STYLE_LABELS = {
	plain: 'Plain', band: 'Colour band', boxed: 'Boxed', underline: 'Underline', stack: 'Stacked',
	rounded: 'Rounded', arch: 'Arch', circle: 'Circle', square: 'Square', polaroid: 'Polaroid', bleed: 'Full bleed',
	bullets: 'Bullets', checks: 'Checklist', numbers: 'Numbered', pills: 'Pills', cards: 'Cards', grid: 'Grid', 'two-col': 'Two columns',
	striped: 'Striped', lined: 'Lined', rows: 'Rows', chips: 'Chips', cells: 'Cells',
	list: 'List', inline: 'Inline', ribbon: 'Ribbon', ticket: 'Ticket', stamp: 'Stamp', banner: 'Banner',
	outline: 'Outline', bar: 'Bar', split: 'Split', timeline: 'Timeline', line: 'Line', dots: 'Dots', thick: 'Thick', accent: 'Accent', space: 'Spacer'
};
var BLOCK_TYPE_LABELS = {
	hero: 'Hero', image: 'Image', points: 'Points', list: 'List', table: 'Table', timetable: 'Timetable', facts: 'Facts',
	offer: 'Offer', cta: 'Call to action', contact: 'Contact', schedule: 'Schedule', menu: 'Menu', quote: 'Quote', divider: 'Divider', footer: 'Footer'
};
var ELEMENT_SIZE_STEPS = { small: 0.9, medium: 1, large: 1.15 };
var LEGACY_TARGETS = {
	'legacy:headline': { label: 'Headline', styleType: 'hero' },
	'legacy:subheadline': { label: 'Subheadline', styleType: 'hero' },
	'legacy:kicker': { label: 'Kicker', styleType: 'hero' },
	'legacy:badge': { label: 'Badge', styleType: 'hero' },
	'legacy:image': { label: 'Photo', styleType: 'image' },
	'legacy:points': { label: 'Points list', styleType: 'points' },
	'legacy:facts': { label: 'Key facts', styleType: 'facts' },
	'legacy:offer': { label: 'Offer', styleType: 'offer' },
	'legacy:cta': { label: 'Call to action', styleType: 'cta' },
	'legacy:links': { label: 'Links', styleType: 'contact' },
	'legacy:contact': { label: 'Contact details', styleType: 'contact' },
	'legacy:footer': { label: 'Footer', styleType: 'footer' }
};
var FREE_QUICK_STYLES = [
	{ id: 'highlight', label: 'Highlighted band', guidance: 'highlight the text with an accent background band and contrasting readable text' },
	{ id: 'outline', label: 'Outlined card', guidance: 'wrap the element in an outlined card with border, padding and rounded corners' },
	{ id: 'pill', label: 'Pill badge', guidance: 'restyle the element as a compact pill badge with a solid accent background' },
	{ id: 'minimal', label: 'Minimal clean', guidance: 'simplify the element to clean minimal typography with generous whitespace' },
	{ id: 'uppercase', label: 'Uppercase label', guidance: 'style the element as a small uppercase tracked label' }
];
var BLOCK_LAYOUT_RECIPES = [
	{ id: 'stacked-poster', name: 'Stacked poster', layout: 'stack', guide: 'hero (plain or stack) -> offer (ribbon or stamp) -> points (checks) -> facts (chips) -> cta (bar) -> footer (line). Centred and loud; works on portrait formats.' },
	{ id: 'split-feature', name: 'Split feature', layout: 'split', guide: 'hero (band) -> image (rounded or arch) -> points (two-col) -> facts (rows) -> cta (pill) -> footer (plain). Photo-led and editorial.' },
	{ id: 'magazine-grid', name: 'Magazine grid', layout: 'magazine', guide: 'hero (underline) -> facts (cells) -> points (grid) -> image (square) -> quote or divider -> cta (outline) -> footer (line). Balanced editorial grid.' },
	{ id: 'ticket-board', name: 'Ticket board', layout: 'ticket', guide: 'hero (boxed) -> offer (ticket) -> timetable or table -> list (checks) -> facts (chips) -> cta (bar) -> footer (band). For events, classes and schedules.' },
	{ id: 'photo-cover', name: 'Photo cover', layout: 'frame', guide: 'hero (stack, with badge) -> image (bleed) -> points (pills) -> offer (circle or stamp) -> cta (pill) -> footer (plain). Big photo-led poster.' },
	{ id: 'notice-card', name: 'Notice card', layout: 'corner', guide: 'hero (boxed or underline) -> facts (rows) -> list (checks) -> contact (pills or grid) -> cta (box) -> footer (band). Clean community or school notice.' },
	{ id: 'menu-list', name: 'Menu list', layout: 'sidebar-left', guide: 'hero (plain or stack) -> menu (list or two-col) -> schedule (rows) -> offer (banner) -> contact (rows) -> cta (outline) -> footer (line). Restaurant and service menus.' },
	{ id: 'timeline-agenda', name: 'Timeline agenda', layout: 'stagger', guide: 'hero (band) -> schedule (timeline) -> list (two-col) -> facts (cells) -> cta (pill) -> footer (plain). Programmes, workshops and multi-session events.' },
	{ id: 'bento-showcase', name: 'Bento showcase', layout: 'bento', guide: 'hero (boxed) -> image (rounded) -> points (cards) -> facts (chips) -> offer (stamp) -> cta (pill) -> footer (line). Modern product or workshop showcase.' },
	{ id: 'sidebar-brief', name: 'Sidebar brief', layout: 'sidebar-left', guide: 'hero (band) -> points (checks) -> facts (rows) -> offer (ticket) -> contact (rows) -> cta (bar). Detail-rich brief with a left rail of key numbers.' },
	{ id: 'sidebar-playbook', name: 'Sidebar playbook', layout: 'sidebar-right', guide: 'hero (underline) -> image (arch) -> list (numbers) -> facts (cells) -> offer (banner) -> cta (box). Programme or class guide with a right rail.' },
	{ id: 'mirror-launch', name: 'Mirror launch', layout: 'mirror', guide: 'hero (stack) -> image (square) -> points (pills) -> facts (grid) -> offer (circle) -> cta (pill) -> footer (band). Mirrored launch announcement.' },
	{ id: 'mosaic-festival', name: 'Mosaic festival', layout: 'mosaic', guide: 'hero (band) -> image (rounded) -> points (two-col) -> facts (chips) -> offer (stamp) -> schedule (cards) -> cta (bar). Lively festival or market poster.' },
	{ id: 'ribbon-announcement', name: 'Ribbon announcement', layout: 'ribbon', guide: 'hero (band) -> points (grid) -> facts (chips) -> offer (ribbon) -> contact (pills) -> cta (pill) -> footer (line). Bold public announcement.' },
	{ id: 'framed-exhibition', name: 'Framed exhibition', layout: 'frame', guide: 'hero (underline) -> image (arch) -> points (bullets) -> facts (cells) -> quote (bar) -> cta (outline) -> footer (line). Gallery or cultural exhibition.' },
	{ id: 'diagonal-sale', name: 'Diagonal sale', layout: 'diagonal', guide: 'hero (stack) -> offer (stamp) -> image (polaroid) -> points (pills) -> facts (chips) -> cta (bar). Energetic sale, fitness or festival flyer.' },
	{ id: 'zigzag-retreat', name: 'Zigzag retreat', layout: 'stagger', guide: 'hero (plain) -> image (rounded) -> points (checks) -> facts (rows) -> offer (circle) -> schedule (timeline) -> cta (pill). Retreat or wellness weekend.' },
	{ id: 'columns-bulletin', name: 'Columns bulletin', layout: 'columns', guide: 'hero (boxed) -> points (checks) -> facts (cells) -> offer (ticket) -> table or list -> cta (bar) -> footer (line). Bulletin with several short items.' },
	{ id: 'layered-premium', name: 'Layered premium', layout: 'layered', guide: 'hero (stack) -> image (square) -> points (bullets) -> facts (rows) -> offer (stamp) -> quote (boxed) -> cta (pill). Premium service or private event.' },
	{ id: 'spotlight-gala', name: 'Spotlight gala', layout: 'spotlight', guide: 'hero (underlined or plain) -> image (circle) -> points (checks) -> facts (chips) -> offer (stamp) -> cta (pill) -> footer (line). Ceremony, gala or wellness event.' },
	{ id: 'corner-offer', name: 'Corner offer', layout: 'corner', guide: 'hero (band) -> offer (ribbon) -> image (rounded) -> points (cards) -> facts (chips) -> cta (bar) -> footer (band). Confident offer-led poster.' },
	{ id: 'banner-workshop', name: 'Banner workshop', layout: 'banner', guide: 'hero (plain) -> image (bleed) -> points (two-col) -> facts (chips) -> offer (ticket) -> contact (pills) -> cta (bar) -> footer (line). Wide workshop or course banner.' },
	{ id: 'minimal-consult', name: 'Minimal consult', layout: 'minimal', guide: 'hero (plain) -> points (numbers) -> facts (rows) -> offer (stamp) -> contact (rows) -> cta (outline) -> footer (line). Calm premium consultation or service.' },
	{ id: 'poster-loud', name: 'Poster loud', layout: 'poster', guide: 'hero (stack) -> offer (ribbon) -> image (rounded) -> points (checks) -> facts (grid) -> cta (bar) -> footer (line). Loud centred poster for portrait formats.' },
	{ id: 'magazine-interview', name: 'Magazine interview', layout: 'magazine', guide: 'hero (underline) -> image (square) -> quote (boxed) -> points (two-col) -> facts (cells) -> cta (outline) -> footer (line). Editorial profile or interview feature.' },
	{ id: 'ticket-class', name: 'Ticket class', layout: 'ticket', guide: 'hero (boxed) -> offer (ticket) -> schedule (rows) -> timetable -> facts (chips) -> contact (pills) -> cta (bar). Class, workshop or course timetable.' },
	{ id: 'mosaic-menu', name: 'Mosaic menu', layout: 'mosaic', guide: 'hero (band) -> menu (two-col) -> image (rounded) -> offer (ribbon) -> schedule (rows) -> contact (rows) -> cta (bar). Restaurant menu or tasting event.' },
	{ id: 'columns-hiring', name: 'Columns hiring', layout: 'columns', guide: 'hero (band) -> points (checks) -> facts (cells) -> list (cards) -> contact (rows) -> cta (bar) -> footer (line). Hiring flyer with role cards.' },
	{ id: 'split-openhouse', name: 'Split open house', layout: 'split', guide: 'hero (underline) -> image (arch) -> facts (rows) -> points (cards) -> schedule (timeline) -> cta (pill) -> footer (band). Open house or venue event.' },
	{ id: 'diagonal-challenge', name: 'Diagonal challenge', layout: 'diagonal', guide: 'hero (stack) -> offer (stamp) -> image (bleed) -> list (numbers) -> facts (chips) -> cta (bar) -> footer (line). Fitness challenge or sports event.' },
	{ id: 'sidebar-series', name: 'Sidebar series', layout: 'sidebar-left', guide: 'hero (underline) -> image (rounded) -> schedule (timeline) -> list (checks) -> facts (rows) -> offer (ticket) -> cta (pill). Multi-week series with dates in the rail.' },
	{ id: 'ribbon-community', name: 'Ribbon community', layout: 'ribbon', guide: 'hero (band) -> facts (chips) -> list (checks) -> contact (pills) -> offer (ribbon) -> cta (pill) -> footer (plain). Community drive or volunteer call.' },
	{ id: 'layered-drop', name: 'Layered drop', layout: 'layered', guide: 'hero (stack) -> image (square) -> offer (stamp) -> points (pills) -> facts (grid) -> cta (bar) -> footer (line). Product drop or new launch.' },
	{ id: 'spotlight-culture', name: 'Spotlight culture', layout: 'spotlight', guide: 'hero (plain) -> image (circle) -> quote (plain) -> points (bullets) -> facts (cells) -> offer (ticket) -> cta (pill). Cultural night, concert or showcase.' },
	{ id: 'framed-service', name: 'Framed service', layout: 'frame', guide: 'hero (underline) -> image (arch) -> list (checks) -> facts (rows) -> offer (banner) -> contact (rows) -> cta (outline). Boutique service or clinic offer.' },
	{ id: 'columns-bootcamp', name: 'Columns bootcamp', layout: 'columns', guide: 'hero (band) -> points (cards) -> facts (chips) -> schedule (cards) -> list (cards) -> cta (bar) -> footer (line). Bootcamp or multi-day programme.' }
];

/* ══ Starter briefs (shown in the empty chat) ══ */
var STARTER_PROMPTS = [
	{ label: 'Weekend workshop', text: 'Workshop flyer: "Watercolour for Beginners", Saturday 17 January, 10am-4pm, Riverside Studio, 14 Mill Lane, $99 including materials, only 12 spots, register at example.com/watercolour or call 555-0142.' },
	{ label: 'Restaurant offer', text: 'Restaurant offer flyer: "2-for-1 pasta night", every Tuesday from 5pm at Casa Nova, 22 Harbour Road, dine-in only, mention the flyer, book on 555-0177.' },
	{ label: 'Hiring flyer', text: 'Hiring flyer for "Barista wanted": part-time weekends, $19 per hour plus tips, no experience needed, apply at jobs@beanhouse.example or in store at 8 King Street.' },
	{ label: 'Community notice', text: 'Community notice: free neighbourhood clean-up, Sunday 8 March, 9am, meet at Maple Park gates, gloves and bags provided, bring the family.' }
];

/* ══ Flyer design system (shared by the preview AND every export) ══
   All sizes are multiples of --u (1% of the flyer width), so the same design
   scales exactly from a 559 px A5 flyer to a 1600 px X banner. */
var FLYER_CSS = [
	'/* Flyer design system - shared by the preview and every export */',
	'.fl-flyer, .fl-flyer * { box-sizing: border-box; }',
	'.fl-flyer {',
	'  --u: 10px; --bg: #ffffff; --ink: #111111; --muted: #555555; --accent: #2563eb; --on-accent: #ffffff;',
	'  --accent2: #f59e0b; --on-accent2: #111111; --panel: #ffffff; --soft: #eef2ff; --line: #e2e8f0; --deep: #1e3a8a;',
	'  position: relative; width: 1080px; height: 1080px; overflow: hidden;',
	'  background: var(--bg); color: var(--ink);',
	'  font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;',
	'  line-height: 1.28; text-rendering: optimizeLegibility; -webkit-font-smoothing: antialiased;',
	'  --f-kick: calc(var(--u) * 2.1); --f-badge: calc(var(--u) * 2.2); --f-head: calc(var(--u) * 8);',
	'  --f-sub: calc(var(--u) * 2.9); --f-point: calc(var(--u) * 2.8); --f-fl: calc(var(--u) * 2);',
	'  --f-fv: calc(var(--u) * 2.5); --f-ol: calc(var(--u) * 1.9); --f-ov: calc(var(--u) * 9);',
	'  --f-on: calc(var(--u) * 2.3); --f-cta: calc(var(--u) * 2.9); --f-ctad: calc(var(--u) * 2.3);',
	'  --f-con: calc(var(--u) * 2.4); --f-foot: calc(var(--u) * 1.95);',
	'  --pad: calc(var(--u) * 5.2); --gap: calc(var(--u) * 2.2); --r: calc(var(--u) * 2);',
	'}',
	'.fl-flyer a { color: inherit; }',
	'',
	'/* Palettes */',
	'.fl-flyer.pal-sunrise { --bg: #FFF8EF; --ink: #1F1300; --muted: #7A5C3E; --accent: #EA580C; --on-accent: #FFFFFF; --accent2: #0F766E; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #FFE8D1; --line: #F1D5B8; --deep: #7C2D12; }',
	'.fl-flyer.pal-ocean { --bg: #F0F8FF; --ink: #0B2540; --muted: #4C6B8A; --accent: #0369A1; --on-accent: #FFFFFF; --accent2: #F59E0B; --on-accent2: #1A1300; --panel: #FFFFFF; --soft: #DCEFFF; --line: #C2DFF5; --deep: #0C4A6E; }',
	'.fl-flyer.pal-forest { --bg: #F2FBF4; --ink: #0F2A1A; --muted: #4B6B58; --accent: #15803D; --on-accent: #FFFFFF; --accent2: #D97706; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #DCF5E3; --line: #BFE5CC; --deep: #14532D; }',
	'.fl-flyer.pal-berry { --bg: #FDF3F8; --ink: #3A0C29; --muted: #7A4A65; --accent: #BE185D; --on-accent: #FFFFFF; --accent2: #7C3AED; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #FBE0EE; --line: #F3C4DC; --deep: #831843; }',
	'.fl-flyer.pal-coral { --bg: #FFF4F2; --ink: #3B0D0C; --muted: #7E4B47; --accent: #E11D48; --on-accent: #FFFFFF; --accent2: #F59E0B; --on-accent2: #1A1300; --panel: #FFFFFF; --soft: #FFE1E0; --line: #F8C4C2; --deep: #881337; }',
	'.fl-flyer.pal-violet { --bg: #F6F3FF; --ink: #1F1B4B; --muted: #5B5680; --accent: #6D28D9; --on-accent: #FFFFFF; --accent2: #EC4899; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #EBE4FF; --line: #D6C9F7; --deep: #4C1D95; }',
	'.fl-flyer.pal-midnight { --bg: #0B1220; --ink: #F8FAFC; --muted: #A3B3C9; --accent: #38BDF8; --on-accent: #06121F; --accent2: #FBBF24; --on-accent2: #111111; --panel: #182238; --soft: #15263B; --line: #2A3A55; --deep: #020617; }',
	'.fl-flyer.pal-gold { --bg: #16120B; --ink: #FBF3DD; --muted: #C7B58A; --accent: #EAB308; --on-accent: #1A1404; --accent2: #FB923C; --on-accent2: #1A1404; --panel: #221C11; --soft: #2A2312; --line: #3B3220; --deep: #0C0905; }',
	'.fl-flyer.pal-mono { --bg: #FAFAF9; --ink: #18181B; --muted: #5F5F68; --accent: #18181B; --on-accent: #FFFFFF; --accent2: #DC2626; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #EFEFEE; --line: #DDDDDA; --deep: #09090B; }',
	'',
	'/* Shape + kind scale: screen formats keep mobile-readable type, print formats keep print type */',
	'.fl-flyer.kind-screen.shape-ultra { --f-kick: calc(var(--u) * 3.2); --f-badge: calc(var(--u) * 3.2); --f-head: calc(var(--u) * 8.8); --f-sub: calc(var(--u) * 3.8); --f-point: calc(var(--u) * 3.7); --f-fl: calc(var(--u) * 3.1); --f-fv: calc(var(--u) * 3.7); --f-ol: calc(var(--u) * 3.1); --f-ov: calc(var(--u) * 10); --f-on: calc(var(--u) * 3.2); --f-cta: calc(var(--u) * 3.9); --f-ctad: calc(var(--u) * 3.3); --f-con: calc(var(--u) * 3.4); --f-foot: calc(var(--u) * 3.1); --pad: calc(var(--u) * 5.6); --gap: calc(var(--u) * 2.4); }',
	'.fl-flyer.kind-screen.shape-ultra .fl-inner { padding-top: calc(var(--u) * 9.5); padding-bottom: calc(var(--u) * 11.5); justify-content: space-between; }',
	'.fl-flyer.kind-screen.shape-ultra .fl-mid { gap: calc(var(--u) * 2.2); }',
	'.fl-flyer.kind-screen.shape-tall { --f-kick: calc(var(--u) * 3.1); --f-badge: calc(var(--u) * 3.1); --f-head: calc(var(--u) * 7.8); --f-sub: calc(var(--u) * 3.5); --f-point: calc(var(--u) * 3.4); --f-fl: calc(var(--u) * 3.1); --f-fv: calc(var(--u) * 3.4); --f-ol: calc(var(--u) * 3.1); --f-ov: calc(var(--u) * 8.6); --f-on: calc(var(--u) * 3.2); --f-cta: calc(var(--u) * 3.6); --f-ctad: calc(var(--u) * 3.1); --f-con: calc(var(--u) * 3.2); --f-foot: calc(var(--u) * 3.1); --gap: calc(var(--u) * 2); }',
	'.fl-flyer.kind-screen.shape-square { --f-kick: calc(var(--u) * 3.1); --f-badge: calc(var(--u) * 3.1); --f-head: calc(var(--u) * 6.6); --f-sub: calc(var(--u) * 3.4); --f-point: calc(var(--u) * 3.3); --f-fl: calc(var(--u) * 3.1); --f-fv: calc(var(--u) * 3.3); --f-ol: calc(var(--u) * 3.1); --f-ov: calc(var(--u) * 7.4); --f-on: calc(var(--u) * 3.1); --f-cta: calc(var(--u) * 3.5); --f-ctad: calc(var(--u) * 3.1); --f-con: calc(var(--u) * 3.2); --f-foot: calc(var(--u) * 3.1); --pad: calc(var(--u) * 4.4); --gap: calc(var(--u) * 1.7); --r: calc(var(--u) * 1.8); }',
	'.fl-flyer.kind-screen.shape-wide {',
	'  --f-kick: calc(var(--u) * 3.1); --f-badge: calc(var(--u) * 3.1); --f-head: calc(var(--u) * 4.9);',
	'  --f-sub: calc(var(--u) * 3.2); --f-point: calc(var(--u) * 3.3); --f-fl: calc(var(--u) * 3.1);',
	'  --f-fv: calc(var(--u) * 3.3); --f-ol: calc(var(--u) * 3.1); --f-ov: calc(var(--u) * 5.4);',
	'  --f-on: calc(var(--u) * 3.1); --f-cta: calc(var(--u) * 3.4); --f-ctad: calc(var(--u) * 3.1);',
	'  --f-con: calc(var(--u) * 3.1); --f-foot: calc(var(--u) * 3.1);',
	'  --pad: calc(var(--u) * 2.6); --gap: calc(var(--u) * 1.1); --r: calc(var(--u) * 1.3);',
	'}',
	'.fl-flyer.kind-print.shape-tall { --gap: calc(var(--u) * 2); }',
	'.fl-flyer.kind-print.shape-wide { --f-kick: calc(var(--u) * 1.7); --f-badge: calc(var(--u) * 1.8); --f-head: calc(var(--u) * 5.4); --f-sub: calc(var(--u) * 2.2); --f-point: calc(var(--u) * 2.2); --f-fl: calc(var(--u) * 1.6); --f-fv: calc(var(--u) * 2); --f-ol: calc(var(--u) * 1.6); --f-ov: calc(var(--u) * 5.4); --f-on: calc(var(--u) * 1.8); --f-cta: calc(var(--u) * 2.3); --f-ctad: calc(var(--u) * 1.8); --f-con: calc(var(--u) * 1.9); --f-foot: calc(var(--u) * 1.6); }',
	'',
	'/* Canvas + structure */',
	'.fl-flyer .fl-canvas { position: absolute; inset: 0; overflow: hidden; background: var(--bg); }',
	'.fl-flyer .fl-orb { position: absolute; border-radius: 50%; pointer-events: none; z-index: 1; }',
	'.fl-flyer .fl-orb-a { width: calc(var(--u) * 50); height: calc(var(--u) * 50); right: calc(var(--u) * -17); top: calc(var(--u) * -15); background: var(--soft); }',
	'.fl-flyer .fl-orb-b { width: calc(var(--u) * 32); height: calc(var(--u) * 32); left: calc(var(--u) * -11); bottom: calc(var(--u) * -8); background: var(--soft); }',
	'.fl-flyer .fl-inner { position: relative; z-index: 2; height: 100%; display: flex; flex-direction: column; justify-content: space-between; padding: var(--pad); gap: var(--gap); min-width: 0; }',
	'.fl-flyer .fl-inner > * { flex: 0 0 auto; min-width: 0; }',
	'.fl-flyer .fl-head { display: flex; align-items: center; justify-content: space-between; gap: calc(var(--u) * 2); min-height: calc(var(--u) * 4.2); }',
	'.fl-flyer .fl-kicker { font-size: var(--f-kick); font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: var(--accent); overflow-wrap: anywhere; }',
	'.fl-flyer .fl-badge { display: inline-block; flex: 0 0 auto; font-size: var(--f-badge); font-weight: 800; letter-spacing: .03em; background: var(--accent2); color: var(--on-accent2); padding: calc(var(--u) * .7) calc(var(--u) * 1.8); border-radius: 999px; transform: rotate(2deg); white-space: nowrap; max-width: 58%; overflow: hidden; text-overflow: ellipsis; }',
	'.fl-flyer .fl-hero { min-width: 0; }',
	'.fl-flyer .fl-headline { margin: 0; font-size: var(--f-head); line-height: 1.0; font-weight: 900; letter-spacing: -.022em; overflow-wrap: anywhere; text-wrap: balance; }',
	'.fl-flyer .fl-hl { color: var(--accent); }',
	'.fl-flyer .fl-sub { margin: calc(var(--u) * 1.5) 0 0; font-size: var(--f-sub); line-height: 1.3; color: var(--muted); max-width: 94%; overflow-wrap: anywhere; }',
	'.fl-flyer .fl-sub a, .fl-flyer .fl-fact-v a, .fl-flyer .fl-contact-v a, .fl-flyer .fl-footer a { color: inherit; text-decoration: underline; text-underline-offset: .12em; }',
	'.fl-flyer .fl-figure { margin: 0; position: relative; height: calc(var(--u) * 28); border-radius: var(--r); overflow: hidden; background: var(--soft); flex: 0 1 auto; min-height: calc(var(--u) * 10); }',
	'.fl-flyer .fl-figure img { display: block; width: 100%; height: 100%; object-fit: cover; }',
	'.fl-flyer.shape-ultra .fl-figure { flex: 1 1 calc(var(--u) * 30); min-height: calc(var(--u) * 20); }',
	'.fl-flyer.shape-tall .fl-figure { flex: 1 1 calc(var(--u) * 26); min-height: calc(var(--u) * 15); }',
	'.fl-flyer.shape-square .fl-figure { height: calc(var(--u) * 18); min-height: calc(var(--u) * 8); }',
	'.fl-flyer .fl-mid { display: flex; flex-direction: column; gap: calc(var(--u) * 2.2); min-width: 0; }',
	'.fl-flyer .fl-points { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--u) * 1.15); }',
	'.fl-flyer .fl-points li { position: relative; padding-left: calc(var(--u) * 3.5); font-size: var(--f-point); font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }',
	'.fl-flyer .fl-points li::before { content: ""; position: absolute; left: 0; top: .36em; width: calc(var(--u) * 1.5); height: calc(var(--u) * 1.5); border-radius: 35%; background: var(--accent); }',
	'.fl-flyer .fl-facts { display: flex; flex-wrap: wrap; gap: calc(var(--u) * 1.5); min-width: 0; }',
	'.fl-flyer .fl-fact { display: flex; flex-direction: column; gap: calc(var(--u) * .25); background: var(--panel); border: 1px solid var(--line); border-radius: calc(var(--u) * 1.5); padding: calc(var(--u) * 1.2) calc(var(--u) * 1.8); min-width: 0; flex: 1 1 auto; max-width: 100%; }',
	'.fl-flyer .fl-fact-l { font-size: var(--f-fl); font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--accent); }',
	'.fl-flyer .fl-fact-v { font-size: var(--f-fv); font-weight: 700; line-height: 1.2; overflow-wrap: anywhere; }',
	'.fl-flyer .fl-offer { display: flex; flex-direction: column; gap: calc(var(--u) * .3); min-width: 0; }',
	'.fl-flyer .fl-offer-label { font-size: var(--f-ol); font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }',
	'.fl-flyer .fl-offer-value { font-size: var(--f-ov); font-weight: 900; line-height: .95; letter-spacing: -.03em; color: var(--accent); overflow-wrap: anywhere; }',
	'.fl-flyer .fl-offer-note { font-size: var(--f-on); font-weight: 600; color: var(--muted); }',
	'.fl-flyer .fl-bottom { margin-top: 0; display: flex; flex-direction: column; gap: calc(var(--u) * 1.7); min-width: 0; }',
	'.fl-flyer .fl-cta { display: flex; align-items: center; justify-content: space-between; gap: calc(var(--u) * 2); text-decoration: none; background: var(--ink); color: var(--bg); border-radius: var(--r); padding: calc(var(--u) * 2) calc(var(--u) * 2.8); }',
	'.fl-flyer .fl-cta-text { display: flex; flex-direction: column; gap: calc(var(--u) * .3); min-width: 0; }',
	'.fl-flyer .fl-cta-label { font-size: var(--f-cta); font-weight: 800; line-height: 1.1; letter-spacing: -.01em; }',
	'.fl-flyer .fl-cta-detail { font-size: var(--f-ctad); opacity: .84; overflow-wrap: anywhere; }',
	'.fl-flyer .fl-cta-arrow { font-size: calc(var(--u) * 3.6); font-weight: 800; line-height: 1; flex: 0 0 auto; }',
	'.fl-flyer .fl-links { display: flex; flex-direction: column; gap: calc(var(--u) * .7); min-width: 0; }',
	'.fl-flyer .fl-link { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: calc(var(--u) * 1); font-size: var(--f-con); color: var(--ink); text-decoration: none; min-width: 0; }',
	'.fl-flyer .fl-link-label { font-weight: 800; color: var(--accent); }',
	'.fl-flyer .fl-link-url { color: var(--muted); overflow-wrap: anywhere; }',
	'.fl-flyer .fl-contact { display: flex; flex-wrap: wrap; gap: calc(var(--u) * 1) calc(var(--u) * 2.4); font-size: var(--f-con); min-width: 0; }',
	'.fl-flyer .fl-contact-item { display: inline-flex; align-items: baseline; gap: calc(var(--u) * .7); min-width: 0; max-width: 100%; }',
	'.fl-flyer .fl-contact-l { font-weight: 800; color: var(--muted); text-transform: uppercase; font-size: var(--f-fl); letter-spacing: .06em; flex: 0 0 auto; }',
	'.fl-flyer .fl-contact-v { font-weight: 700; overflow-wrap: anywhere; }',
	'.fl-flyer .fl-footer { border-top: 1px solid var(--line); padding-top: calc(var(--u) * 1.3); font-size: var(--f-foot); color: var(--muted); line-height: 1.35; overflow-wrap: anywhere; }',
	'',
	'/* Wide shapes: two-column banner with an optional photo strip on the right */',
	'.fl-flyer.shape-wide .fl-inner {',
	'  padding-right: calc(32% + var(--pad)); display: grid;',
	'  grid-template-columns: minmax(0, 1.06fr) minmax(0, .94fr);',
	'  grid-template-rows: auto auto minmax(0, 1fr) auto auto;',
	'  grid-template-areas: "head mid" "hero mid" "hero offer" "hero bottom" "footer footer";',
	'  column-gap: calc(var(--u) * 2.6); row-gap: var(--gap); align-content: start;',
	'}',
	'.fl-flyer.shape-wide.no-img .fl-inner { padding-right: var(--pad); }',
	'.fl-flyer.shape-wide .fl-head { grid-area: head; min-height: 0; }',
	'.fl-flyer.shape-wide .fl-hero { grid-area: hero; align-self: start; }',
	'.fl-flyer.shape-wide .fl-mid { grid-area: mid; display: flex; flex-direction: column; gap: calc(var(--u) * 1.2); align-self: start; }',
	'.fl-flyer.shape-wide .fl-offer { grid-area: offer; align-self: end; flex-direction: row; flex-wrap: wrap; align-items: baseline; gap: calc(var(--u) * .2) calc(var(--u) * 1.2); }',
	'.fl-flyer.shape-wide .fl-offer-label { width: auto; }',
	'.fl-flyer.shape-wide .fl-bottom { grid-area: bottom; margin-top: 0; align-self: end; gap: calc(var(--u) * 1.1); }',
	'.fl-flyer.shape-wide .fl-footer { grid-area: footer; }',
	'.fl-flyer.shape-wide .fl-figure { position: absolute; top: 0; right: 0; bottom: 0; width: 32%; height: auto; margin: 0; min-height: 0; border-radius: 0; z-index: -1; }',
	'.fl-flyer.shape-wide .fl-figure::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, var(--bg) 0%, transparent 30%); }',
	'.fl-flyer.shape-wide .fl-points { gap: calc(var(--u) * .6); }',
	'.fl-flyer.shape-wide .fl-points li { padding-left: calc(var(--u) * 2.8); }',
	'.fl-flyer.shape-wide .fl-points li::before { width: calc(var(--u) * 1.15); height: calc(var(--u) * 1.15); }',
	'.fl-flyer.shape-wide .fl-facts { flex-direction: column; flex-wrap: nowrap; gap: calc(var(--u) * .5); }',
	'.fl-flyer.shape-wide .fl-fact { flex-direction: row; align-items: baseline; gap: calc(var(--u) * .8); padding: calc(var(--u) * .45) calc(var(--u) * .9); border-radius: calc(var(--u) * .9); background: transparent; border: 0; border-bottom: 1px solid var(--line); }',
	'.fl-flyer.shape-wide .fl-fact-l { flex: 0 0 auto; font-size: var(--f-fl); }',
	'.fl-flyer.shape-wide .fl-fact-v { font-size: var(--f-fv); }',
	'.fl-flyer.shape-wide .fl-cta { padding: calc(var(--u) * 1.1) calc(var(--u) * 1.8); gap: calc(var(--u) * 1.4); }',
	'.fl-flyer.shape-wide .fl-cta-arrow { font-size: var(--f-cta); }',
	'.fl-flyer.shape-wide .fl-links { flex-direction: row; flex-wrap: wrap; gap: calc(var(--u) * .4) calc(var(--u) * 1.8); }',
	'',
	'/* Template: bold */',
	'.fl-flyer.tpl-bold .fl-hero { background: var(--accent); color: var(--on-accent); border-radius: calc(var(--u) * 3); padding: calc(var(--u) * 3.8) calc(var(--u) * 4) calc(var(--u) * 4); }',
	'.fl-flyer.tpl-bold .fl-hero .fl-hl { background: var(--on-accent); color: var(--accent); padding: 0 calc(var(--u) * .5); border-radius: calc(var(--u) * .8); }',
	'.fl-flyer.tpl-bold .fl-hero .fl-sub { color: var(--on-accent); opacity: .92; }',
	'.fl-flyer.tpl-bold .fl-points { display: grid; grid-template-columns: 1fr 1fr; gap: calc(var(--u) * 1.2) calc(var(--u) * 2.2); }',
	'.fl-flyer.tpl-bold .fl-offer-value { color: var(--accent); }',
	'',
	'/* Template: split */',
	'.fl-flyer.tpl-split .fl-head, .fl-flyer.tpl-split .fl-hero { background: var(--accent); color: var(--on-accent); margin-left: calc(var(--pad) * -1); margin-right: calc(var(--pad) * -1); }',
	'.fl-flyer.tpl-split .fl-head { margin-bottom: calc(var(--gap) * -1); padding: calc(var(--u) * 3.4) var(--pad) calc(var(--u) * .6); position: relative; z-index: 2; }',
	'.fl-flyer.tpl-split:not(.shape-ultra) .fl-head { margin-top: calc(var(--pad) * -1); }',
	'.fl-flyer.shape-ultra.tpl-split .fl-head { border-radius: calc(var(--u) * 2) calc(var(--u) * 2) 0 0; padding-top: calc(var(--u) * 2.4); }',
	'.fl-flyer.tpl-split .fl-hero { padding: calc(var(--u) * .8) var(--pad) calc(var(--u) * 4.4); position: relative; z-index: 2; }',
	'.fl-flyer.tpl-split.no-head .fl-hero { padding-top: calc(var(--u) * 3.6); }',
	'.fl-flyer.tpl-split.no-head:not(.shape-ultra) .fl-hero { margin-top: calc(var(--pad) * -1); }',
	'.fl-flyer.tpl-split .fl-kicker { color: var(--on-accent); opacity: .92; }',
	'.fl-flyer.tpl-split .fl-headline { color: var(--on-accent); }',
	'.fl-flyer.tpl-split .fl-hero .fl-hl { background: var(--on-accent); color: var(--accent); padding: 0 calc(var(--u) * .5); border-radius: calc(var(--u) * .7); }',
	'.fl-flyer.tpl-split .fl-sub { color: var(--on-accent); opacity: .92; }',
	'.fl-flyer.tpl-split .fl-figure { margin-top: calc(var(--u) * -3.2); border: calc(var(--u) * .7) solid var(--bg); border-radius: calc(var(--u) * 2.6); z-index: 3; }',
	'.fl-flyer.tpl-split .fl-facts { flex-direction: column; flex-wrap: nowrap; gap: 0; }',
	'.fl-flyer.tpl-split .fl-fact { flex-direction: row; align-items: baseline; gap: calc(var(--u) * 1.4); background: transparent; border: 0; border-bottom: 1px dashed var(--line); border-radius: 0; padding: calc(var(--u) * .75) 0; }',
	'.fl-flyer.tpl-split .fl-fact-l { flex: 0 0 auto; min-width: calc(var(--u) * 11); }',
	'.fl-flyer.tpl-split .fl-points li::before { border-radius: 999px; }',
	'',
	'/* Template: editorial */',
	'.fl-flyer.tpl-editorial .fl-head { border-top: calc(var(--u) * .42) solid var(--ink); border-bottom: 1px solid var(--line); padding: calc(var(--u) * 1.4) 0; }',
	'.fl-flyer.tpl-editorial .fl-headline { font-family: Georgia, "Times New Roman", serif; font-weight: 700; letter-spacing: -.01em; }',
	'.fl-flyer.tpl-editorial .fl-hl { font-style: italic; color: var(--accent); }',
	'.fl-flyer.tpl-editorial .fl-hero { text-align: center; }',
	'.fl-flyer.tpl-editorial .fl-sub { margin-left: auto; margin-right: auto; }',
	'.fl-flyer.tpl-editorial .fl-mid { align-items: center; }',
	'.fl-flyer.tpl-editorial .fl-points { text-align: left; align-self: stretch; max-width: 88%; margin: 0 auto; }',
	'.fl-flyer.tpl-editorial .fl-points li::before { border-radius: 0; width: calc(var(--u) * 1.1); height: calc(var(--u) * 1.1); transform: rotate(45deg); top: .42em; }',
	'.fl-flyer.tpl-editorial .fl-facts { justify-content: center; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding: calc(var(--u) * 1.5) 0; width: 100%; }',
	'.fl-flyer.tpl-editorial .fl-fact { background: transparent; border: 0; border-radius: 0; padding: 0 calc(var(--u) * 1.6); text-align: center; flex: 0 1 auto; }',
	'.fl-flyer.tpl-editorial .fl-offer { text-align: center; align-items: center; }',
	'.fl-flyer.tpl-editorial .fl-offer-value { font-family: Georgia, "Times New Roman", serif; font-weight: 700; }',
	'.fl-flyer.tpl-editorial .fl-cta { border-radius: calc(var(--u) * .7); justify-content: center; }',
	'.fl-flyer.tpl-editorial .fl-contact, .fl-flyer.tpl-editorial .fl-links { justify-content: center; }',
	'.fl-flyer.tpl-editorial .fl-footer { text-align: center; }',
	'.fl-flyer.tpl-editorial .fl-figure { border-radius: calc(var(--u) * .8); }',
	'',
	'/* Template: ticket */',
	'.fl-flyer.tpl-ticket .fl-head { border-bottom: calc(var(--u) * .32) dashed var(--line); padding-bottom: calc(var(--u) * 1.8); }',
	'.fl-flyer.tpl-ticket .fl-hl { background: var(--accent); color: var(--on-accent); padding: 0 calc(var(--u) * .55); border-radius: calc(var(--u) * .8); }',
	'.fl-flyer.tpl-ticket .fl-offer { background: var(--accent); color: var(--on-accent); border-radius: var(--r); padding: calc(var(--u) * 1.7) calc(var(--u) * 2.8); }',
	'.fl-flyer.tpl-ticket .fl-offer-label { color: var(--on-accent); opacity: .85; }',
	'.fl-flyer.tpl-ticket .fl-offer-value { color: var(--on-accent); }',
	'.fl-flyer.tpl-ticket .fl-offer-note { color: var(--on-accent); opacity: .9; }',
	'.fl-flyer.tpl-ticket .fl-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(calc(var(--u) * 22), 1fr)); gap: calc(var(--u) * 1); }',
	'.fl-flyer.tpl-ticket .fl-fact { border: calc(var(--u) * .22) dashed var(--line); background: transparent; border-radius: calc(var(--u) * 1.4); padding: calc(var(--u) * .9) calc(var(--u) * 1.4); }',
	'.fl-flyer.tpl-ticket .fl-cta { background: var(--accent); color: var(--on-accent); }',
	'',
	'/* Template: photo */',
	'.fl-flyer.tpl-photo { --ink: #FFFFFF; --muted: rgba(255,255,255,.84); --line: rgba(255,255,255,.3); --panel: rgba(255,255,255,.14); --soft: rgba(255,255,255,.16); --bg: #0B1220; }',
	'.fl-flyer.tpl-photo .fl-canvas { background: linear-gradient(155deg, var(--accent), var(--deep)); }',
	'.fl-flyer.tpl-photo .fl-canvas::before { content: ""; position: absolute; inset: 0; z-index: 1; background: linear-gradient(180deg, rgba(4,8,16,.14) 0%, rgba(4,8,16,.62) 100%); }',
	'.fl-flyer.tpl-photo .fl-figure { position: absolute; inset: 0; width: auto; height: auto; margin: 0; border-radius: 0; min-height: 0; z-index: -1; }',
	'.fl-flyer.tpl-photo .fl-figure::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(4,8,16,.08) 0%, rgba(4,8,16,.34) 38%, rgba(4,8,16,.8) 70%, rgba(4,8,16,.96) 100%); }',
	'.fl-flyer.tpl-photo .fl-orb { display: none; }',
	'.fl-flyer.tpl-photo .fl-kicker { color: #FFFFFF; }',
	'.fl-flyer.tpl-photo .fl-hl { background: transparent; color: #FFD84D; padding: 0; }',
	'.fl-flyer.tpl-photo .fl-points li::before { background: #FFD84D; }',
	'.fl-flyer.tpl-photo .fl-offer-value { color: #FFD84D; }',
	'.fl-flyer.tpl-photo .fl-cta { background: var(--accent); color: var(--on-accent); }',
	'.fl-flyer.tpl-photo .fl-headline, .fl-flyer.tpl-photo .fl-sub { text-shadow: 0 calc(var(--u) * .3) calc(var(--u) * 1.6) rgba(0,0,0,.45); }',
	'',
	'/* Template: notice */',
	'.fl-flyer.tpl-notice .fl-head { margin-left: calc(var(--pad) * -1); margin-right: calc(var(--pad) * -1); padding: calc(var(--u) * 2.2) var(--pad); background: var(--accent); color: var(--on-accent); }',
	'.fl-flyer.tpl-notice:not(.shape-ultra) .fl-head { margin-top: calc(var(--pad) * -1); }',
	'.fl-flyer.shape-ultra.tpl-notice .fl-head { border-radius: calc(var(--u) * 2); }',
	'.fl-flyer.tpl-notice .fl-kicker { color: var(--on-accent); }',
	'.fl-flyer.tpl-notice .fl-badge { background: var(--on-accent); color: var(--accent); transform: none; }',
	'.fl-flyer.tpl-notice .fl-hl { box-shadow: inset 0 -0.26em 0 var(--soft); }',
	'.fl-flyer.tpl-notice .fl-facts { flex-direction: column; flex-wrap: nowrap; gap: 0; border: 1px solid var(--line); border-radius: calc(var(--u) * 1.4); overflow: hidden; background: var(--panel); }',
	'.fl-flyer.tpl-notice .fl-fact { flex-direction: row; align-items: baseline; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; padding: calc(var(--u) * 1.1) calc(var(--u) * 2); background: transparent; }',
	'.fl-flyer.tpl-notice .fl-fact:last-child { border-bottom: 0; }',
	'.fl-flyer.tpl-notice .fl-fact-l { flex: 0 0 auto; width: calc(var(--u) * 13); }',
	'.fl-flyer.tpl-notice .fl-cta { background: var(--accent); color: var(--on-accent); }',
	'.fl-flyer.tpl-notice .fl-points li::before { border-radius: 999px; }',
	'',
	'/* Template: agenda */',
	'.fl-flyer.tpl-agenda .fl-hero { border-left: calc(var(--u) * 1.15) solid var(--accent); padding-left: calc(var(--u) * 3); }',
	'.fl-flyer.tpl-agenda .fl-points { counter-reset: ag; gap: calc(var(--u) * 1.2); }',
	'.fl-flyer.tpl-agenda .fl-points li { counter-increment: ag; padding-left: calc(var(--u) * 6.2); font-weight: 700; }',
	'.fl-flyer.tpl-agenda .fl-points li::before { content: counter(ag, decimal-leading-zero); position: absolute; left: 0; top: 0; width: auto; height: auto; background: transparent; border-radius: 0; color: var(--accent); font-size: calc(var(--f-point) * 1.12); font-weight: 900; line-height: inherit; }',
	'.fl-flyer.tpl-agenda .fl-offer { border: calc(var(--u) * .28) solid var(--accent); border-radius: var(--r); padding: calc(var(--u) * 1.8) calc(var(--u) * 2.6); }',
	'.fl-flyer.tpl-agenda .fl-cta { background: var(--ink); color: var(--bg); }',
	'',
	'/* Template: magazine */',
	'.fl-flyer.tpl-magazine .fl-head { border-bottom: calc(var(--u) * .45) solid var(--ink); padding-bottom: calc(var(--u) * 1.2); }',
	'.fl-flyer.tpl-magazine .fl-headline { font-family: Georgia, "Times New Roman", serif; font-weight: 700; letter-spacing: -.035em; line-height: .94; }',
	'.fl-flyer.tpl-magazine .fl-hl { background: var(--ink); color: var(--bg); padding: 0 calc(var(--u) * .45); }',
	'.fl-flyer.tpl-magazine .fl-sub { font-family: Georgia, "Times New Roman", serif; font-style: italic; }',
	'.fl-flyer.tpl-magazine .fl-figure { border-radius: 0; border-top: calc(var(--u) * .5) solid var(--accent); border-bottom: calc(var(--u) * .5) solid var(--accent); }',
	'.fl-flyer.tpl-magazine .fl-mid { border-top: 1px solid var(--line); padding-top: calc(var(--u) * 1.4); }',
	'.fl-flyer.tpl-magazine .fl-points { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * .8) calc(var(--u) * 2); }',
	'.fl-flyer.tpl-magazine .fl-facts { border-top: 1px solid var(--line); padding-top: calc(var(--u) * 1.2); }',
	'.fl-flyer.tpl-magazine .fl-fact { background: transparent; border: 0; border-radius: 0; padding: 0 calc(var(--u) * 1.4) 0 0; }',
	'.fl-flyer.tpl-magazine .fl-offer { flex-direction: row; flex-wrap: wrap; align-items: baseline; gap: calc(var(--u) * 1.2); border-left: calc(var(--u) * .5) solid var(--accent); padding-left: calc(var(--u) * 1.6); }',
	'.fl-flyer.tpl-magazine .fl-offer-value { font-family: Georgia, "Times New Roman", serif; color: var(--ink); }',
	'.fl-flyer.tpl-magazine .fl-cta { border-radius: 0; background: var(--ink); color: var(--bg); }',
	'.fl-flyer.tpl-magazine .fl-footer { border-top: calc(var(--u) * .3) solid var(--ink); padding-top: calc(var(--u) * 1); font-style: italic; }',
	'',
	'/* Template: poster */',
	'.fl-flyer.tpl-poster .fl-inner { border: calc(var(--u) * .55) solid var(--ink); border-radius: calc(var(--u) * .6); }',
	'.fl-flyer.tpl-poster .fl-hero { text-align: center; }',
	'.fl-flyer.tpl-poster .fl-headline { text-transform: uppercase; letter-spacing: -.01em; }',
	'.fl-flyer.tpl-poster .fl-sub { margin-left: auto; margin-right: auto; }',
	'.fl-flyer.tpl-poster .fl-offer { text-align: center; align-items: center; border-top: calc(var(--u) * .3) solid var(--line); border-bottom: calc(var(--u) * .3) solid var(--line); padding: calc(var(--u) * 1) 0; }',
	'.fl-flyer.tpl-poster .fl-offer-value { font-size: calc(var(--f-ov) * .9); }',
	'.fl-flyer.tpl-poster .fl-points { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * .6) calc(var(--u) * 1.8); }',
	'.fl-flyer.tpl-poster .fl-facts { justify-content: center; }',
	'.fl-flyer.tpl-poster .fl-fact { text-align: center; border: 0; background: transparent; padding-left: calc(var(--u) * 1.4); padding-right: calc(var(--u) * 1.4); }',
	'.fl-flyer.tpl-poster .fl-cta { justify-content: center; border-radius: calc(var(--u) * .8); background: var(--accent); color: var(--on-accent); }',
	'.fl-flyer.tpl-poster .fl-links, .fl-flyer.tpl-poster .fl-contact { justify-content: center; }',
	'.fl-flyer.tpl-poster .fl-footer { text-align: center; }',
	'',
	'/* Template: sidebar */',
	'.fl-flyer.tpl-sidebar .fl-canvas::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 12%; background: var(--accent); box-shadow: inset calc(var(--u) * -.8) 0 0 var(--accent2); z-index: 1; }',
	'.fl-flyer.tpl-sidebar .fl-inner { padding-left: calc(var(--pad) + 10.5%); }',
	'.fl-flyer.tpl-sidebar .fl-head { border-bottom: 1px solid var(--line); padding-bottom: calc(var(--u) * 1.2); }',
	'.fl-flyer.tpl-sidebar .fl-headline { font-family: "Arial Narrow", "Helvetica Neue", Arial, sans-serif; font-weight: 900; }',
	'.fl-flyer.tpl-sidebar .fl-figure { border-radius: 0 calc(var(--r) * 1.6) 0 0; }',
	'.fl-flyer.tpl-sidebar .fl-points li::before { border-radius: 0; background: var(--accent2); }',
	'.fl-flyer.tpl-sidebar .fl-cta { border-radius: 0; }',
	'.fl-flyer.tpl-sidebar .fl-footer { border-top-color: var(--ink); }',
	'',
	'/* Template: brutal */',
	'.fl-flyer.tpl-brutal .fl-hero { background: var(--panel); border: calc(var(--u) * .45) solid var(--ink); box-shadow: calc(var(--u) * .7) calc(var(--u) * .7) 0 var(--accent); padding: calc(var(--u) * 2.2) calc(var(--u) * 2.4); }',
	'.fl-flyer.tpl-brutal .fl-headline { text-transform: uppercase; font-family: Impact, "Arial Black", "Arial Narrow", sans-serif; letter-spacing: .005em; line-height: .94; }',
	'.fl-flyer.tpl-brutal .fl-hl { background: var(--accent2); color: var(--on-accent2); padding: 0 calc(var(--u) * .4); }',
	'.fl-flyer.tpl-brutal .fl-sub { font-weight: 700; }',
	'.fl-flyer.tpl-brutal .fl-points li::before { border-radius: 0; background: var(--accent2); border: 1px solid var(--ink); }',
	'.fl-flyer.tpl-brutal .fl-facts .fl-fact { border: calc(var(--u) * .22) solid var(--ink); border-radius: 0; background: var(--panel); box-shadow: calc(var(--u) * .32) calc(var(--u) * .32) 0 var(--accent); }',
	'.fl-flyer.tpl-brutal .fl-offer { background: var(--ink); color: var(--bg); border: calc(var(--u) * .3) solid var(--accent2); padding: calc(var(--u) * 1.2) calc(var(--u) * 1.8); }',
	'.fl-flyer.tpl-brutal .fl-offer-label, .fl-flyer.tpl-brutal .fl-offer-note { color: var(--bg); opacity: .88; }',
	'.fl-flyer.tpl-brutal .fl-offer-value { color: var(--accent2); }',
	'.fl-flyer.tpl-brutal .fl-cta { background: var(--accent2); color: var(--on-accent2); border: calc(var(--u) * .3) solid var(--ink); border-radius: 0; box-shadow: calc(var(--u) * .45) calc(var(--u) * .45) 0 var(--ink); }',
	'.fl-flyer.tpl-brutal .fl-footer { border-top: calc(var(--u) * .3) solid var(--ink); font-weight: 700; }',
	'',
	'/* Template: spotlight */',
	'.fl-flyer.tpl-spotlight .fl-canvas { background: radial-gradient(circle at 50% 18%, var(--soft) 0%, var(--bg) 58%, var(--bg) 100%); }',
	'.fl-flyer.tpl-spotlight .fl-inner { text-align: center; }',
	'.fl-flyer.tpl-spotlight .fl-head { justify-content: center; }',
	'.fl-flyer.tpl-spotlight .fl-headline { font-family: Georgia, "Times New Roman", serif; font-weight: 700; }',
	'.fl-flyer.tpl-spotlight .fl-sub { margin-left: auto; margin-right: auto; }',
	'.fl-flyer.tpl-spotlight .fl-figure { border-radius: calc(var(--u) * 6); border: calc(var(--u) * .4) solid var(--panel); }',
	'.fl-flyer.tpl-spotlight .fl-points { align-items: center; text-align: left; max-width: 86%; margin-left: auto; margin-right: auto; }',
	'.fl-flyer.tpl-spotlight .fl-facts { justify-content: center; }',
	'.fl-flyer.tpl-spotlight .fl-fact { background: transparent; border: 0; align-items: center; text-align: center; padding-left: calc(var(--u) * 1.4); padding-right: calc(var(--u) * 1.4); }',
	'.fl-flyer.tpl-spotlight .fl-offer { align-items: center; text-align: center; }',
	'.fl-flyer.tpl-spotlight .fl-cta { justify-content: center; border-radius: 999px; background: var(--accent); color: var(--on-accent); }',
	'.fl-flyer.tpl-spotlight .fl-links, .fl-flyer.tpl-spotlight .fl-contact { justify-content: center; }',
	'.fl-flyer.tpl-spotlight .fl-footer { text-align: center; border-top: 1px solid var(--line); }',
	'',
	"/* Template: bento */",
	".fl-flyer.tpl-bento .fl-hero { background: var(--panel); border: calc(var(--u) * .24) solid var(--line); border-left: calc(var(--u) * 1.1) solid var(--accent); border-radius: var(--r); padding: calc(var(--u) * 2.2) calc(var(--u) * 2.8); }",
	".fl-flyer.tpl-bento .fl-head { margin-bottom: calc(var(--u) * 1); }",
	".fl-flyer.tpl-bento .fl-hl { background: var(--soft); color: var(--accent); padding: 0 calc(var(--u) * .4); border-radius: calc(var(--u) * .5); }",
	".fl-flyer.tpl-bento .fl-mid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1.2); align-items: stretch; }",
	".fl-flyer.tpl-bento .fl-points { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.5); }",
	".fl-flyer.tpl-bento .fl-facts { display: grid; grid-template-columns: 1fr; gap: calc(var(--u) * .8); align-content: start; }",
	".fl-flyer.tpl-bento .fl-fact { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * .9) calc(var(--u) * 1.2); }",
	".fl-flyer.tpl-bento .fl-offer { background: var(--soft); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.4) calc(var(--u) * 1.8); }",
	".fl-flyer.tpl-bento .fl-cta { background: var(--accent); color: var(--on-accent); border-radius: var(--r); }",
	"",
	"/* Template: diagonal */",
	".fl-flyer.tpl-diagonal .fl-canvas::before { content: \"\"; position: absolute; z-index: 1; right: 0; top: 0; width: 56%; height: 100%; background: linear-gradient(160deg, var(--accent), var(--deep)); clip-path: polygon(30% 0, 100% 0, 100% 100%, 0 100%); opacity: .16; pointer-events: none; }",
	".fl-flyer.tpl-diagonal .fl-inner { position: relative; z-index: 2; }",
	".fl-flyer.tpl-diagonal .fl-hero { padding-left: calc(var(--u) * 2.4); border-left: calc(var(--u) * .8) solid var(--accent); }",
	".fl-flyer.tpl-diagonal .fl-headline { text-transform: uppercase; letter-spacing: -.015em; }",
	".fl-flyer.tpl-diagonal .fl-hl { color: var(--accent); }",
	".fl-flyer.tpl-diagonal .fl-figure { height: calc(var(--u) * 22); border-radius: var(--r); box-shadow: calc(var(--u) * 1.2) calc(var(--u) * 1.2) 0 var(--soft); }",
	".fl-flyer.shape-ultra.tpl-diagonal .fl-figure { flex: 0 1 calc(var(--u) * 20); min-height: calc(var(--u) * 20); height: calc(var(--u) * 20); }",
	".fl-flyer.tpl-diagonal .fl-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * .8); }",
	".fl-flyer.tpl-diagonal .fl-fact { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * .65) calc(var(--u) * 1); }",
	".fl-flyer.tpl-diagonal .fl-offer { align-items: flex-start; }",
	".fl-flyer.tpl-diagonal .fl-cta { border-radius: 999px; background: var(--accent); color: var(--on-accent); }",
	"",
	"/* Template: gallery */",
	".fl-flyer.tpl-gallery .fl-head { justify-content: center; letter-spacing: .2em; border-bottom: 1px solid var(--line); padding-bottom: calc(var(--u) * 1); }",
	".fl-flyer.tpl-gallery .fl-hero { text-align: center; }",
	".fl-flyer.tpl-gallery .fl-headline { font-family: \"Palatino Linotype\", \"Book Antiqua\", Palatino, Georgia, serif; font-weight: 700; letter-spacing: -.01em; }",
	".fl-flyer.tpl-gallery .fl-sub { margin-left: auto; margin-right: auto; font-family: Georgia, \"Times New Roman\", serif; font-style: italic; }",
	".fl-flyer.tpl-gallery .fl-figure { border: calc(var(--u) * 1.1) solid var(--panel); outline: 1px solid var(--line); outline-offset: calc(var(--u) * -.9); box-shadow: 0 calc(var(--u) * 1) calc(var(--u) * 3) rgba(0, 0, 0, .16); border-radius: calc(var(--u) * .4); }",
	".fl-flyer.tpl-gallery .fl-points { max-width: 86%; margin-left: auto; margin-right: auto; }",
	".fl-flyer.tpl-gallery .fl-facts { justify-content: center; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding: calc(var(--u) * 1) 0; }",
	".fl-flyer.tpl-gallery .fl-fact { background: transparent; border: 0; text-align: center; align-items: center; padding: 0 calc(var(--u) * 1.4); }",
	".fl-flyer.tpl-gallery .fl-offer { align-items: center; text-align: center; }",
	".fl-flyer.tpl-gallery .fl-offer-value { font-family: \"Palatino Linotype\", Georgia, serif; font-weight: 700; }",
	".fl-flyer.tpl-gallery .fl-cta { background: transparent; color: var(--ink); border: calc(var(--u) * .26) solid var(--accent); border-radius: 0; justify-content: center; }",
	".fl-flyer.tpl-gallery .fl-cta-label { color: var(--accent); }",
	".fl-flyer.tpl-gallery .fl-contact, .fl-flyer.tpl-gallery .fl-links { justify-content: center; }",
	".fl-flyer.tpl-gallery .fl-footer { text-align: center; }",
	"",
	"/* Template: newspaper */",
	".fl-flyer.tpl-newspaper .fl-head { border-top: calc(var(--u) * .7) solid var(--ink); border-bottom: calc(var(--u) * .18) solid var(--ink); padding: calc(var(--u) * .8) 0; }",
	".fl-flyer.tpl-newspaper .fl-kicker { color: var(--ink); letter-spacing: .22em; }",
	".fl-flyer.tpl-newspaper .fl-headline { font-family: Georgia, \"Times New Roman\", serif; font-weight: 700; letter-spacing: -.02em; line-height: .98; }",
	".fl-flyer.tpl-newspaper .fl-sub { font-family: Georgia, \"Times New Roman\", serif; font-style: italic; border-bottom: 1px solid var(--line); padding-bottom: calc(var(--u) * .8); }",
	".fl-flyer.tpl-newspaper .fl-mid { border-top: 1px solid var(--line); padding-top: calc(var(--u) * 1.2); }",
	".fl-flyer.tpl-newspaper .fl-points { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * .8) calc(var(--u) * 1.8); }",
	".fl-flyer.tpl-newspaper .fl-points li::before { border-radius: 0; width: calc(var(--u) * 1.1); height: calc(var(--u) * 1.1); transform: rotate(45deg); top: .42em; }",
	".fl-flyer.tpl-newspaper .fl-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0; border-top: 1px solid var(--ink); border-bottom: 1px solid var(--ink); }",
	".fl-flyer.tpl-newspaper .fl-fact { background: transparent; border: 0; border-right: 1px solid var(--line); border-radius: 0; padding: calc(var(--u) * .8) calc(var(--u) * 1.2); }",
	".fl-flyer.tpl-newspaper .fl-fact:nth-child(even) { border-right: 0; }",
	".fl-flyer.tpl-newspaper .fl-offer { flex-direction: row; align-items: baseline; gap: calc(var(--u) * 1.2); border-left: calc(var(--u) * .4) solid var(--accent); padding-left: calc(var(--u) * 1.4); }",
	".fl-flyer.tpl-newspaper .fl-offer-value { font-family: Georgia, \"Times New Roman\", serif; color: var(--ink); }",
	".fl-flyer.tpl-newspaper .fl-cta { border-radius: 0; background: var(--ink); color: var(--bg); }",
	".fl-flyer.tpl-newspaper .fl-footer { border-top: calc(var(--u) * .3) solid var(--ink); font-style: italic; }",
	"",
	"/* Template: ribbon */",
	".fl-flyer.tpl-ribbon .fl-inner { gap: calc(var(--u) * 1.6); }",
	".fl-flyer.tpl-ribbon .fl-hero { background: var(--accent); color: var(--on-accent); border-radius: var(--r); padding: calc(var(--u) * 1.9) calc(var(--u) * 2.6); }",
	".fl-flyer.tpl-ribbon .fl-kicker { color: var(--on-accent); opacity: .9; }",
	".fl-flyer.tpl-ribbon .fl-headline { color: var(--on-accent); }",
	".fl-flyer.tpl-ribbon .fl-hl { background: var(--on-accent); color: var(--accent); padding: 0 calc(var(--u) * .45); border-radius: calc(var(--u) * .6); }",
	".fl-flyer.tpl-ribbon .fl-sub { color: var(--on-accent); opacity: .92; }",
	".fl-flyer.tpl-ribbon .fl-facts { justify-content: center; }",
	".fl-flyer.tpl-ribbon .fl-fact { background: var(--panel); border: 1px solid var(--line); border-radius: 999px; padding: calc(var(--u) * .5) calc(var(--u) * 1.3); text-align: center; align-items: center; }",
	".fl-flyer.tpl-ribbon .fl-offer { background: var(--accent2); color: var(--on-accent2); border-radius: var(--r); padding: calc(var(--u) * 1) calc(var(--u) * 1.8); align-items: flex-start; }",
	".fl-flyer.tpl-ribbon .fl-offer-label, .fl-flyer.tpl-ribbon .fl-offer-value, .fl-flyer.tpl-ribbon .fl-offer-note { color: var(--on-accent2); }",
	".fl-flyer.tpl-ribbon .fl-cta { border-radius: 999px; background: var(--ink); color: var(--bg); justify-content: center; }",
	".fl-flyer.tpl-ribbon .fl-footer { text-align: center; }",
	"",
	"/* Template: luxe */",
	".fl-flyer.tpl-luxe .fl-head { border-bottom: 1px solid var(--line); padding-bottom: calc(var(--u) * 1.2); }",
	".fl-flyer.tpl-luxe .fl-kicker { letter-spacing: .28em; }",
	".fl-flyer.tpl-luxe .fl-headline { font-family: \"Palatino Linotype\", \"Book Antiqua\", Palatino, Georgia, serif; font-weight: 700; letter-spacing: -.015em; line-height: 1.02; }",
	".fl-flyer.tpl-luxe .fl-hl { font-style: italic; color: var(--accent); }",
	".fl-flyer.tpl-luxe .fl-sub { max-width: 82%; }",
	".fl-flyer.tpl-luxe .fl-figure { border-radius: calc(var(--u) * .3); }",
	".fl-flyer.tpl-luxe .fl-points { gap: calc(var(--u) * 1.4); }",
	".fl-flyer.tpl-luxe .fl-points li::before { width: calc(var(--u) * .7); height: calc(var(--u) * .7); border-radius: 0; transform: rotate(45deg); background: var(--accent); top: .5em; }",
	".fl-flyer.tpl-luxe .fl-facts { flex-direction: column; flex-wrap: nowrap; gap: 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }",
	".fl-flyer.tpl-luxe .fl-fact { flex-direction: row; align-items: baseline; gap: calc(var(--u) * 1.4); background: transparent; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; padding: calc(var(--u) * .7) 0; }",
	".fl-flyer.tpl-luxe .fl-fact:last-child { border-bottom: 0; }",
	".fl-flyer.tpl-luxe .fl-fact-l { flex: 0 0 auto; min-width: calc(var(--u) * 12); }",
	".fl-flyer.tpl-luxe .fl-offer { align-items: flex-start; }",
	".fl-flyer.tpl-luxe .fl-offer-value { font-family: \"Palatino Linotype\", \"Book Antiqua\", Palatino, Georgia, serif; font-weight: 700; }",
	".fl-flyer.tpl-luxe .fl-cta { background: transparent; color: var(--ink); border: calc(var(--u) * .22) solid var(--ink); border-radius: 0; }",
	".fl-flyer.tpl-luxe .fl-footer { border-top: 1px solid var(--line); letter-spacing: .02em; }",
	"",
	"/* Template: sticker */",
	".fl-flyer.tpl-sticker .fl-inner { gap: calc(var(--u) * 1.6); }",
	".fl-flyer.tpl-sticker .fl-head { justify-content: flex-start; }",
	".fl-flyer.tpl-sticker .fl-badge { transform: rotate(-4deg) scale(1.08); }",
	".fl-flyer.tpl-sticker .fl-hero { border: calc(var(--u) * .35) dashed var(--accent); border-radius: calc(var(--u) * 2.4); padding: calc(var(--u) * 1.6) calc(var(--u) * 2.2); background: var(--panel); }",
	".fl-flyer.tpl-sticker .fl-hl { background: var(--accent2); color: var(--on-accent2); padding: 0 calc(var(--u) * .45); border-radius: 999px; }",
	".fl-flyer.tpl-sticker .fl-figure { border: calc(var(--u) * .55) solid var(--accent); border-radius: calc(var(--u) * 3); }",
	".fl-flyer.tpl-sticker .fl-points li::before { border-radius: 50%; width: calc(var(--u) * 1.8); height: calc(var(--u) * 1.8); }",
	".fl-flyer.tpl-sticker .fl-facts .fl-fact { border-radius: 999px; padding: calc(var(--u) * .7) calc(var(--u) * 1.4); background: var(--soft); border: 1px solid var(--line); }",
	".fl-flyer.tpl-sticker .fl-offer { align-items: center; align-self: center; transform: rotate(-2deg); border: calc(var(--u) * .38) solid var(--accent); border-radius: calc(var(--u) * 2.4); padding: calc(var(--u) * .8) calc(var(--u) * 1.8); background: var(--panel); }",
	".fl-flyer.tpl-sticker .fl-cta { border-radius: 999px; background: var(--accent); color: var(--on-accent); }",
	".fl-flyer.tpl-sticker .fl-footer { text-align: center; }",
	"",
	"/* Template: band */",
	".fl-flyer.tpl-band .fl-inner { gap: calc(var(--u) * 1.5); }",
	".fl-flyer.tpl-band .fl-figure { height: calc(var(--u) * 21); }",
	".fl-flyer.tpl-band .fl-hero { background: var(--soft); border-radius: var(--r); padding: calc(var(--u) * 1.5) calc(var(--u) * 2.2); }",
	".fl-flyer.tpl-band .fl-mid { border-top: calc(var(--u) * .25) solid var(--line); border-bottom: calc(var(--u) * .25) solid var(--line); padding: calc(var(--u) * .7) 0; }",
	".fl-flyer.tpl-band .fl-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * .7); }",
	".fl-flyer.tpl-band .fl-fact { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * .6) calc(var(--u) * 1); }",
	".fl-flyer.tpl-band .fl-offer { background: var(--accent); color: var(--on-accent); border-radius: var(--r); padding: calc(var(--u) * .9) calc(var(--u) * 1.8); align-items: flex-start; }",
	".fl-flyer.tpl-band .fl-offer-label, .fl-flyer.tpl-band .fl-offer-value, .fl-flyer.tpl-band .fl-offer-note { color: var(--on-accent); }",
	".fl-flyer.tpl-band .fl-cta { background: var(--ink); color: var(--bg); border-radius: 0; justify-content: center; }",
	".fl-flyer.tpl-band .fl-footer { background: var(--soft); border-top: 0; border-radius: var(--r); padding: calc(var(--u) * .75) calc(var(--u) * 1.2); text-align: center; }",
	'/* Wide-shape adjustments for specific templates */',
	'.fl-flyer.shape-wide .fl-figure::after { pointer-events: none; }',
	'.fl-flyer.shape-wide.tpl-photo .fl-inner { padding-right: var(--pad); display: block; }',
	'.fl-flyer.shape-wide.tpl-photo .fl-figure { width: 100%; }',
	'.fl-flyer.shape-wide.tpl-photo .fl-figure::after { background: linear-gradient(90deg, rgba(4,8,16,.94) 0%, rgba(4,8,16,.74) 44%, rgba(4,8,16,.28) 100%); }',
	'.fl-flyer.shape-wide.tpl-photo .fl-canvas::before { background: linear-gradient(90deg, rgba(4,8,16,.94) 0%, rgba(4,8,16,.74) 44%, rgba(4,8,16,.28) 100%); }',
	'.fl-flyer.shape-wide.tpl-editorial .fl-hero { text-align: left; }',
	'.fl-flyer.shape-wide.tpl-editorial .fl-sub { margin-left: 0; }',
	'.fl-flyer.shape-wide.tpl-editorial .fl-mid { align-items: stretch; }',
	'.fl-flyer.shape-wide.tpl-editorial .fl-facts { flex-direction: column; align-items: stretch; border: 0; padding: 0; }',
	'.fl-flyer.shape-wide.tpl-editorial .fl-fact { text-align: left; padding: calc(var(--u) * .4) 0; }',
	'.fl-flyer.shape-wide.tpl-editorial .fl-cta { justify-content: space-between; }',
	'.fl-flyer.shape-wide.tpl-editorial .fl-contact, .fl-flyer.shape-wide.tpl-editorial .fl-links { justify-content: flex-start; }',
	'.fl-flyer.shape-wide.tpl-editorial .fl-head { padding: calc(var(--u) * .7) 0; }',
	'.fl-flyer.shape-wide.tpl-bold .fl-points { display: grid; grid-template-columns: 1fr; }',
	'.fl-flyer.shape-wide.tpl-split .fl-head { margin: 0; padding: 0 0 calc(var(--u) * .6); background: transparent; color: inherit; border-bottom: calc(var(--u) * .3) solid var(--accent); position: static; }',
	'.fl-flyer.shape-wide.tpl-split .fl-kicker { color: var(--accent); opacity: 1; }',
	'.fl-flyer.shape-wide.tpl-split .fl-hero { margin: 0; padding: calc(var(--u) * 1.4) calc(var(--u) * 1.8); border-radius: var(--r); }',
	'.fl-flyer.shape-wide.tpl-split .fl-figure { border: 0; border-radius: 0; margin: 0; }',
	'.fl-flyer.shape-wide.tpl-notice .fl-head { margin: 0; border-radius: var(--r); padding: calc(var(--u) * 1.4) calc(var(--u) * 1.8); }',
	'.fl-flyer.shape-wide.tpl-ticket .fl-facts, .fl-flyer.shape-wide.tpl-notice .fl-facts { display: flex; flex-direction: column; }',
	'.fl-flyer.shape-wide .fl-points { display: flex; flex-direction: column; }',
	"/* Wide-shape adjustments for the expanded template set */",
	".fl-flyer.shape-wide.tpl-bento .fl-hero { padding: calc(var(--u) * 1.1) calc(var(--u) * 1.6); }",
	".fl-flyer.shape-wide.tpl-bento .fl-mid { display: flex; flex-direction: column; gap: calc(var(--u) * .5); }",
	".fl-flyer.shape-wide.tpl-bento .fl-points { padding: calc(var(--u) * .7) calc(var(--u) * .9); }",
	".fl-flyer.shape-wide.tpl-bento .fl-fact { padding: calc(var(--u) * .4) calc(var(--u) * .7); }",
	".fl-flyer.shape-wide.tpl-bento .fl-offer { padding: calc(var(--u) * .6) calc(var(--u) * .9); }",
	".fl-flyer.shape-wide.tpl-diagonal .fl-hero { padding-left: calc(var(--u) * 1.2); }",
	".fl-flyer.shape-wide.tpl-diagonal .fl-facts,",
	".fl-flyer.shape-wide.tpl-newspaper .fl-facts,",
	".fl-flyer.shape-wide.tpl-band .fl-facts { display: flex; flex-direction: column; gap: calc(var(--u) * .4); }",
	".fl-flyer.shape-wide.tpl-diagonal .fl-fact,",
	".fl-flyer.shape-wide.tpl-newspaper .fl-fact,",
	".fl-flyer.shape-wide.tpl-band .fl-fact { padding: calc(var(--u) * .35) calc(var(--u) * .6); }",
	".fl-flyer.shape-wide.tpl-newspaper .fl-facts { border-top: 1px solid var(--ink); border-bottom: 1px solid var(--ink); }",
	".fl-flyer.shape-wide.tpl-ribbon .fl-hero { padding: calc(var(--u) * 1.2) calc(var(--u) * 1.8); }",
	".fl-flyer.shape-wide.tpl-ribbon .fl-offer { padding: calc(var(--u) * .7) calc(var(--u) * 1); }",
	".fl-flyer.shape-wide.tpl-ribbon .fl-fact { padding: calc(var(--u) * .35) calc(var(--u) * .8); }",
	".fl-flyer.shape-wide.tpl-band .fl-hero { padding: calc(var(--u) * 1) calc(var(--u) * 1.4); }",
	".fl-flyer.shape-wide.tpl-band .fl-footer { padding: calc(var(--u) * .6) calc(var(--u) * .9); }",
	".fl-flyer.shape-wide.tpl-gallery .fl-figure { border-width: calc(var(--u) * .5); }",
	".fl-flyer.shape-wide.tpl-sticker .fl-hero { padding: calc(var(--u) * 1.1) calc(var(--u) * 1.5); }",
	".fl-flyer.shape-wide.tpl-sticker .fl-offer { padding: calc(var(--u) * .6) calc(var(--u) * 1.1); }",
	".fl-flyer.shape-wide.tpl-luxe .fl-facts { flex-direction: column; }",
	"",
].join('\n');

var FLYER_EXTRA_CSS = `
/* ── Rich design modifiers (design dictionary) ── */
.fl-flyer { --font-head: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif; --font-body: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif; }
.fl-flyer.tpl-free { font-family: var(--font-body); }
.fl-flyer.font-condensed, .fl-flyer.font-condensed .fl-headline, .fl-flyer.font-condensed .fl-offer-value { font-family: "Arial Narrow", "Helvetica Neue", Arial, sans-serif; }
.fl-flyer.font-condensed { --font-head: "Arial Narrow", "Helvetica Neue", Arial, sans-serif; }
.fl-flyer.font-serif, .fl-flyer.font-serif .fl-headline, .fl-flyer.font-serif .fl-offer-value { font-family: Georgia, "Times New Roman", serif; }
.fl-flyer.font-serif { --font-head: Georgia, "Times New Roman", serif; --font-body: Georgia, "Times New Roman", serif; }
.fl-flyer.font-elegant, .fl-flyer.font-elegant .fl-headline, .fl-flyer.font-elegant .fl-offer-value { font-family: "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif; }
.fl-flyer.font-elegant { --font-head: "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif; --font-body: Georgia, "Times New Roman", serif; }
.fl-flyer.font-display, .fl-flyer.font-display .fl-headline, .fl-flyer.font-display .fl-offer-value { font-family: Impact, "Arial Black", "Arial Narrow", sans-serif; letter-spacing: 0; }
.fl-flyer.font-display { --font-head: Impact, "Arial Black", "Arial Narrow", sans-serif; }
.fl-flyer.font-mono, .fl-flyer.font-mono .fl-headline, .fl-flyer.font-mono .fl-offer-value { font-family: Consolas, "Courier New", monospace; }
.fl-flyer.font-mono { --font-head: Consolas, "Courier New", monospace; }
.fl-flyer .fl-canvas::after { content: ""; position: absolute; inset: 0; z-index: 0; pointer-events: none; }
.fl-flyer.bg-soft .fl-canvas::after { background: radial-gradient(circle at 86% 8%, var(--soft) 0, transparent 40%), radial-gradient(circle at 8% 94%, var(--soft) 0, transparent 36%); }
.fl-flyer.bg-gradient .fl-canvas::after { background: linear-gradient(135deg, var(--soft) 0%, var(--bg) 42%, var(--soft) 100%); opacity: .85; }
.fl-flyer.bg-dots .fl-canvas::after { background-image: radial-gradient(var(--line) calc(var(--u) * .24), transparent calc(var(--u) * .26)); background-size: calc(var(--u) * 3) calc(var(--u) * 3); opacity: .7; }
.fl-flyer.bg-grid .fl-canvas::after { background-image: linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px); background-size: calc(var(--u) * 4) calc(var(--u) * 4); opacity: .55; }
.fl-flyer.bg-stripes .fl-canvas::after { background: repeating-linear-gradient(135deg, var(--soft) 0 calc(var(--u) * 2.2), transparent calc(var(--u) * 2.2) calc(var(--u) * 4.4)); opacity: .7; }
.fl-flyer.bg-split .fl-canvas::after { background: linear-gradient(115deg, var(--soft) 0 38%, transparent 38.2%); }
.fl-flyer.tpl-photo .fl-canvas::after { display: none; }
.fl-flyer .fl-orb-c { display: none; }
.fl-flyer.decor-none .fl-orb { display: none; }
.fl-flyer.decor-rings .fl-orb { background: transparent; border: calc(var(--u) * .55) solid var(--accent); opacity: .28; }
.fl-flyer.decor-confetti .fl-orb-a, .fl-flyer.decor-confetti .fl-orb-b { display: none; }
.fl-flyer.decor-confetti .fl-orb-c { display: block; left: 12%; top: 11%; width: calc(var(--u) * 1.6); height: calc(var(--u) * 1.6); background: var(--accent); opacity: .85; box-shadow: calc(var(--u) * 8) calc(var(--u) * 2) 0 0 var(--accent2), calc(var(--u) * 16) calc(var(--u) * -3) 0 0 var(--accent), calc(var(--u) * 24) calc(var(--u) * 4) 0 0 var(--soft), calc(var(--u) * 31) calc(var(--u) * -5) 0 0 var(--accent2), calc(var(--u) * 4) calc(var(--u) * 9) 0 0 var(--accent2), calc(var(--u) * 21) calc(var(--u) * 12) 0 0 var(--accent), calc(var(--u) * 38) calc(var(--u) * 2) 0 0 var(--accent); }
.fl-flyer.decor-waves .fl-orb-a, .fl-flyer.decor-waves .fl-orb-b { display: none; }
.fl-flyer.decor-waves .fl-orb-c { display: block; width: calc(var(--u) * 74); height: calc(var(--u) * 74); left: calc(var(--u) * -22); bottom: calc(var(--u) * -44); background: transparent; border: calc(var(--u) * 5) solid var(--soft); box-shadow: 0 0 0 calc(var(--u) * 4) var(--bg), 0 0 0 calc(var(--u) * 9) var(--soft); }
.fl-flyer.decor-arch .fl-orb-b { display: none; }
.fl-flyer.decor-arch .fl-orb-a { left: 28%; right: auto; top: calc(var(--u) * -22); width: calc(var(--u) * 52); height: calc(var(--u) * 78); border-radius: 0 0 calc(var(--u) * 26) calc(var(--u) * 26); background: var(--soft); }
.fl-flyer.rad-sharp { --r: calc(var(--u) * .35); }
.fl-flyer.rad-round { --r: calc(var(--u) * 3.8); }
.fl-flyer.rad-sharp .fl-fact, .fl-flyer.rad-sharp .fl-offer, .fl-flyer.rad-sharp .fl-points li::before { border-radius: calc(var(--u) * .35); }
.fl-flyer.rad-round .fl-fact, .fl-flyer.rad-round .fl-offer { border-radius: calc(var(--u) * 2.8); }
.fl-flyer.ds-img-arch:not(.tpl-photo):not(.shape-wide) .fl-figure { border-radius: calc(var(--u) * 18) calc(var(--u) * 18) var(--r) var(--r); }
.fl-flyer.ds-img-square:not(.tpl-photo):not(.shape-wide) .fl-figure { border-radius: 0; }
.fl-flyer.ds-img-polaroid:not(.tpl-photo):not(.shape-wide) .fl-figure { border: calc(var(--u) * 1.1) solid #ffffff; box-shadow: 0 calc(var(--u) * 1.2) calc(var(--u) * 2.6) rgba(0, 0, 0, .24); transform: rotate(-1.2deg); }

/* ── Free design root ── */
.fl-flyer.fl-free-flyer .fl-free-root { position: absolute; inset: 0; overflow: hidden; }
.fl-flyer.fl-free-flyer .fl-free-root *, .fl-flyer.fl-free-flyer .fl-free-root *::before, .fl-flyer.fl-free-flyer .fl-free-root *::after { box-sizing: border-box; }

/* ── Block layout (rich JSON) ── */
.fl-flyer.tpl-free .fl-blocks { gap: calc(var(--u) * 2.4); }
.fl-flyer.shape-wide .fl-inner.fl-blocks { padding-right: var(--pad); display: flex; flex-direction: column; grid-template-columns: none; grid-template-rows: none; grid-template-areas: none; justify-content: space-between; }
.fl-flyer.shape-wide .fl-blocks { gap: calc(var(--u) * 1); }
.fl-flyer.shape-wide .flb-hero.bstyle-band, .fl-flyer.shape-wide .flb-hero.bstyle-boxed { padding: calc(var(--u) * 1.1) calc(var(--u) * 1.6); }
.fl-flyer.shape-wide .flb-headline { font-size: var(--f-head); }
.fl-flyer.shape-wide .flb-sub { font-size: var(--f-sub); margin-top: calc(var(--u) * .5); }
.fl-flyer.shape-wide .flb-points { gap: calc(var(--u) * .4); }
.fl-flyer.shape-wide .flb-points li { font-size: var(--f-point); }
.fl-flyer.shape-wide .flb-facts { gap: calc(var(--u) * .4); }
.fl-flyer.shape-wide .flb-facts.bstyle-cells { gap: calc(var(--u) * .5) calc(var(--u) * 1.2); }
.fl-flyer.shape-wide .flb-facts.bstyle-cells .flb-fact-v { font-size: var(--f-fv); }
.fl-flyer.shape-wide .flb-facts.bstyle-chips { gap: calc(var(--u) * .5); }
.fl-flyer.shape-wide .flb-facts.bstyle-chips .flb-fact { padding: calc(var(--u) * .45) calc(var(--u) * .8); }
.fl-flyer.shape-wide .flb-offer.bstyle-banner, .fl-flyer.shape-wide .flb-offer.bstyle-ribbon, .fl-flyer.shape-wide .flb-offer.bstyle-ticket { padding: calc(var(--u) * .6) calc(var(--u) * 1.1); }
.fl-flyer.shape-wide .flb-offer-v { font-size: var(--f-ov); }
.fl-flyer.shape-wide .flb-cta { padding: calc(var(--u) * .7) calc(var(--u) * 1.2); }
.fl-flyer.shape-wide .flb-cta-label { font-size: var(--f-cta); }
.fl-flyer.shape-wide .flb-cta-detail { font-size: var(--f-ctad); }
.fl-flyer.shape-wide .flb-footer { padding-top: calc(var(--u) * .5); font-size: var(--f-foot); }
.fl-flyer.shape-wide .flb-list-items li { font-size: var(--f-point); }
.fl-flyer.shape-wide .flb-table th, .fl-flyer.shape-wide .flb-table td { padding: calc(var(--u) * .35) calc(var(--u) * .5); }
.fl-flyer.shape-wide .flb-tt th, .fl-flyer.shape-wide .flb-tt td { padding: calc(var(--u) * .3) calc(var(--u) * .4); }
.fl-flyer .flb { min-width: 0; }
.fl-flyer .flb-kicker { font-family: var(--font-body); font-size: var(--f-kick); font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: var(--accent); overflow-wrap: anywhere; }
.fl-flyer .flb-badge { display: inline-block; font-size: var(--f-badge); font-weight: 800; letter-spacing: .03em; background: var(--accent2); color: var(--on-accent2); padding: calc(var(--u) * .6) calc(var(--u) * 1.7); border-radius: 999px; transform: rotate(2deg); white-space: nowrap; max-width: 60%; overflow: hidden; text-overflow: ellipsis; }
.fl-flyer .flb-headrow { display: flex; align-items: center; justify-content: space-between; gap: calc(var(--u) * 2); margin-bottom: calc(var(--u) * 1.2); }
.fl-flyer .flb-headline { margin: 0; font-family: var(--font-head); font-size: var(--f-head); line-height: 1.02; font-weight: 900; letter-spacing: -.022em; overflow-wrap: anywhere; text-wrap: balance; }
.fl-flyer .fl-hl { color: var(--accent); }
.fl-flyer .flb-sub { margin: calc(var(--u) * 1.2) 0 0; font-size: var(--f-sub); line-height: 1.32; color: var(--muted); max-width: 94%; overflow-wrap: anywhere; }
.fl-flyer .flb-hero.bstyle-band { background: var(--accent); color: var(--on-accent); padding: calc(var(--u) * 3) calc(var(--u) * 3.4); border-radius: var(--r); }
.fl-flyer .flb-hero.bstyle-band .flb-headline, .fl-flyer .flb-hero.bstyle-band .flb-sub, .fl-flyer .flb-hero.bstyle-band .flb-kicker { color: var(--on-accent); }
.fl-flyer .flb-hero.bstyle-band .flb-sub { opacity: .92; }
.fl-flyer .flb-hero.bstyle-band .fl-hl { background: var(--on-accent); color: var(--accent); padding: 0 calc(var(--u) * .5); border-radius: calc(var(--u) * .8); }
.fl-flyer .flb-hero.bstyle-band .flb-badge { background: var(--on-accent); color: var(--accent); }
.fl-flyer .flb-hero.bstyle-boxed { border: calc(var(--u) * .28) solid var(--accent); background: var(--panel); padding: calc(var(--u) * 2.6) calc(var(--u) * 3); border-radius: var(--r); }
.fl-flyer .flb-hero.bstyle-underline .flb-headline { display: inline-block; border-bottom: calc(var(--u) * .7) solid var(--accent); padding-bottom: calc(var(--u) * 1.1); }
.fl-flyer .flb-hero.bstyle-stack .flb-headline { font-size: calc(var(--f-head) * 1.08); }
.fl-flyer .flb-hero.bstyle-stack .flb-kicker { display: inline-block; background: var(--soft); padding: calc(var(--u) * .5) calc(var(--u) * 1.4); border-radius: 999px; letter-spacing: .08em; }
.fl-flyer .flb-image { margin: 0; position: relative; overflow: hidden; background: var(--soft); border-radius: var(--r); }
.fl-flyer .flb-image img { display: block; width: 100%; height: 100%; object-fit: cover; }
.fl-flyer .flb-image figcaption { position: relative; padding: calc(var(--u) * .8) calc(var(--u) * 1.2); font-size: var(--f-fl); color: var(--muted); line-height: 1.3; }
.fl-flyer .flb-image.bstyle-rounded { height: calc(var(--u) * 26); }
.fl-flyer .flb-image.bstyle-rounded figcaption { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, .55); color: #ffffff; }
.fl-flyer .flb-image.bstyle-arch { height: calc(var(--u) * 28); border-radius: calc(var(--u) * 40) calc(var(--u) * 40) var(--r) var(--r); }
.fl-flyer .flb-image.bstyle-circle { width: calc(var(--u) * 46); height: calc(var(--u) * 46); border-radius: 50%; margin-left: auto; margin-right: auto; }
.fl-flyer .flb-image.bstyle-circle figcaption { position: absolute; left: 0; right: 0; bottom: calc(var(--u) * 2); background: rgba(0, 0, 0, .55); color: #ffffff; text-align: center; }
.fl-flyer .flb-image.bstyle-square { height: calc(var(--u) * 24); border-radius: 0; }
.fl-flyer .flb-image.bstyle-square figcaption { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, .55); color: #ffffff; }
.fl-flyer .flb-image.bstyle-polaroid { height: auto; padding: calc(var(--u) * 1.2) calc(var(--u) * 1.2) calc(var(--u) * 2.6); background: #ffffff; border-radius: calc(var(--u) * .6); box-shadow: 0 calc(var(--u) * 1.1) calc(var(--u) * 2.4) rgba(0, 0, 0, .25); transform: rotate(-1.2deg); }
.fl-flyer .flb-image.bstyle-polaroid img { height: calc(var(--u) * 24); border-radius: calc(var(--u) * .3); }
.fl-flyer .flb-image.bstyle-polaroid figcaption { text-align: center; color: #475569; padding-bottom: 0; }
.fl-flyer .flb-image.bstyle-bleed { margin-left: calc(var(--pad) * -1); margin-right: calc(var(--pad) * -1); height: calc(var(--u) * 30); border-radius: 0; }
.fl-flyer .flb-image.bstyle-bleed figcaption { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, .55); color: #ffffff; }
.fl-flyer .flb-image.bstyle-rounded.bsize-small, .fl-flyer .flb-image.bstyle-square.bsize-small { height: calc(var(--u) * 18); }
.fl-flyer .flb-image.bstyle-rounded.bsize-large, .fl-flyer .flb-image.bstyle-square.bsize-large { height: calc(var(--u) * 36); }
.fl-flyer .flb-image.bstyle-arch.bsize-small { height: calc(var(--u) * 20); }
.fl-flyer .flb-image.bstyle-arch.bsize-large { height: calc(var(--u) * 38); }
.fl-flyer .flb-image.bstyle-circle.bsize-small { width: calc(var(--u) * 34); height: calc(var(--u) * 34); }
.fl-flyer .flb-image.bstyle-circle.bsize-large { width: calc(var(--u) * 60); height: calc(var(--u) * 60); }
.fl-flyer .flb-points { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--u) * 1.1); }
.fl-flyer .flb-points li { position: relative; padding-left: calc(var(--u) * 3.4); font-size: var(--f-point); font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
.fl-flyer .flb-points.bstyle-bullets li::before { content: ""; position: absolute; left: 0; top: .36em; width: calc(var(--u) * 1.5); height: calc(var(--u) * 1.5); border-radius: 35%; background: var(--accent); }
.fl-flyer .flb-points.bstyle-checks li::before { content: "✓"; position: absolute; left: 0; top: 0; color: var(--accent); font-weight: 900; font-size: calc(var(--f-point) * 1.05); line-height: 1.15; }
.fl-flyer .flb-points.bstyle-numbers { counter-reset: flbn; }
.fl-flyer .flb-points.bstyle-numbers li { counter-increment: flbn; padding-left: calc(var(--u) * 4.4); }
.fl-flyer .flb-points.bstyle-numbers li::before { content: counter(flbn) "."; position: absolute; left: 0; top: 0; color: var(--accent); font-weight: 900; }
.fl-flyer .flb-points.bstyle-pills { flex-direction: row; flex-wrap: wrap; gap: calc(var(--u) * 1); }
.fl-flyer .flb-points.bstyle-pills li { padding: calc(var(--u) * .7) calc(var(--u) * 1.6); background: var(--soft); border: 1px solid var(--line); border-radius: 999px; font-size: calc(var(--f-point) * .95); padding-left: calc(var(--u) * 1.6); }
.fl-flyer .flb-points.bstyle-pills li::before { display: none; }
.fl-flyer .flb-points.bstyle-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1.2); }
.fl-flyer .flb-points.bstyle-cards li { padding: calc(var(--u) * 1.4); background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding-left: calc(var(--u) * 1.4); }
.fl-flyer .flb-points.bstyle-cards li::before { display: none; }
.fl-flyer .flb-points.bstyle-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * .8) calc(var(--u) * 2); }
.fl-flyer .flb-points.bstyle-two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * .8) calc(var(--u) * 2); }
.fl-flyer .flb-points.bstyle-two-col li { font-size: calc(var(--f-point) * .95); }
.fl-flyer .flb-facts { display: flex; flex-direction: column; gap: calc(var(--u) * 1); }
.fl-flyer .flb-fact { display: flex; flex-direction: column; gap: calc(var(--u) * .2); min-width: 0; }
.fl-flyer .flb-fact-l { font-size: var(--f-fl); font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--accent); }
.fl-flyer .flb-fact-v { font-size: var(--f-fv); font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
.fl-flyer .flb-facts.bstyle-rows .flb-fact { flex-direction: row; align-items: baseline; gap: calc(var(--u) * 1.4); border-bottom: 1px dashed var(--line); padding: calc(var(--u) * .7) 0; }
.fl-flyer .flb-facts.bstyle-rows .flb-fact-l { flex: 0 0 auto; min-width: calc(var(--u) * 11); }
.fl-flyer .flb-facts.bstyle-chips { flex-direction: row; flex-wrap: wrap; gap: calc(var(--u) * 1.2); }
.fl-flyer .flb-facts.bstyle-chips .flb-fact { flex: 1 1 auto; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.1) calc(var(--u) * 1.6); }
.fl-flyer .flb-facts.bstyle-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1); }
.fl-flyer .flb-facts.bstyle-grid .flb-fact { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.1) calc(var(--u) * 1.5); }
.fl-flyer .flb-facts.bstyle-cells { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1.3) calc(var(--u) * 2); }
.fl-flyer .flb-facts.bstyle-cells .flb-fact-v { font-size: calc(var(--f-fv) * 1.05); }
.fl-flyer .flb-offer { display: flex; flex-direction: column; gap: calc(var(--u) * .2); min-width: 0; }
.fl-flyer .flb-offer-l { font-size: var(--f-ol); font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
.fl-flyer .flb-offer-v { font-size: var(--f-ov); font-weight: 900; line-height: .95; letter-spacing: -.03em; color: var(--accent); overflow-wrap: anywhere; font-family: var(--font-head); }
.fl-flyer .flb-offer-n { font-size: var(--f-on); font-weight: 600; color: var(--muted); }
.fl-flyer .flb-offer.bstyle-ribbon { background: var(--accent); color: var(--on-accent); padding: calc(var(--u) * 1.5) calc(var(--u) * 2.4); border-radius: var(--r); }
.fl-flyer .flb-offer.bstyle-ribbon .flb-offer-v, .fl-flyer .flb-offer.bstyle-ribbon .flb-offer-l, .fl-flyer .flb-offer.bstyle-ribbon .flb-offer-n { color: var(--on-accent); }
.fl-flyer .flb-offer.bstyle-ribbon .flb-offer-l, .fl-flyer .flb-offer.bstyle-ribbon .flb-offer-n { opacity: .88; }
.fl-flyer .flb-offer.bstyle-ticket { border: calc(var(--u) * .24) dashed var(--accent); background: var(--panel); padding: calc(var(--u) * 1.5) calc(var(--u) * 2.2); border-radius: var(--r); }
.fl-flyer .flb-offer.bstyle-stamp { align-self: flex-start; border: calc(var(--u) * .4) solid var(--accent); padding: calc(var(--u) * 1.1) calc(var(--u) * 2); border-radius: calc(var(--u) * 1); transform: rotate(-2deg); }
.fl-flyer .flb-offer.bstyle-banner { background: var(--ink); color: var(--bg); padding: calc(var(--u) * 1.5) calc(var(--u) * 2.2); border-radius: var(--r); }
.fl-flyer .flb-offer.bstyle-banner .flb-offer-v, .fl-flyer .flb-offer.bstyle-banner .flb-offer-l, .fl-flyer .flb-offer.bstyle-banner .flb-offer-n { color: var(--bg); }
.fl-flyer .flb-offer.bstyle-circle { align-self: center; width: calc(var(--u) * 32); height: calc(var(--u) * 32); border-radius: 50%; background: var(--accent); color: var(--on-accent); display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: calc(var(--u) * 2); }
.fl-flyer .flb-offer.bstyle-circle .flb-offer-v { font-size: calc(var(--f-ov) * .62); color: var(--on-accent); }
.fl-flyer .flb-offer.bstyle-circle .flb-offer-l, .fl-flyer .flb-offer.bstyle-circle .flb-offer-n { color: var(--on-accent); opacity: .9; }
.fl-flyer .flb-cta { display: flex; align-items: center; justify-content: space-between; gap: calc(var(--u) * 2); text-decoration: none; background: var(--ink); color: var(--bg); border-radius: var(--r); padding: calc(var(--u) * 1.8) calc(var(--u) * 2.6); }
.fl-flyer .flb-cta-text { display: flex; flex-direction: column; gap: calc(var(--u) * .2); min-width: 0; }
.fl-flyer .flb-cta-label { font-size: var(--f-cta); font-weight: 800; line-height: 1.1; }
.fl-flyer .flb-cta-detail { font-size: var(--f-ctad); opacity: .85; overflow-wrap: anywhere; }
.fl-flyer .flb-cta-arrow { font-size: calc(var(--u) * 3.4); font-weight: 800; line-height: 1; flex: 0 0 auto; }
.fl-flyer .flb-cta.bstyle-pill { border-radius: 999px; background: var(--accent); color: var(--on-accent); }
.fl-flyer .flb-cta.bstyle-outline { background: transparent; color: var(--ink); border: calc(var(--u) * .3) solid var(--accent); }
.fl-flyer .flb-cta.bstyle-outline .flb-cta-label { color: var(--accent); }
.fl-flyer .flb-cta.bstyle-box { background: var(--panel); color: var(--ink); border: 1px solid var(--line); }
.fl-flyer .flb-cta.bstyle-box .flb-cta-label { color: var(--accent); }
.fl-flyer .flb-cta.bstyle-split { background: var(--soft); color: var(--ink); }
.fl-flyer .flb-cta.bstyle-split .flb-cta-label { color: var(--accent); }
.fl-flyer .flb-contact { display: flex; flex-wrap: wrap; gap: calc(var(--u) * .8) calc(var(--u) * 2.2); font-size: var(--f-con); }
.fl-flyer .flb-contact-item { display: inline-flex; align-items: baseline; gap: calc(var(--u) * .7); min-width: 0; max-width: 100%; }
.fl-flyer .flb-contact-l { font-weight: 800; color: var(--muted); text-transform: uppercase; font-size: var(--f-fl); letter-spacing: .06em; flex: 0 0 auto; }
.fl-flyer .flb-contact-v { font-weight: 700; overflow-wrap: anywhere; }
.fl-flyer .flb-contact.bstyle-rows { flex-direction: column; gap: calc(var(--u) * .7); }
.fl-flyer .flb-contact.bstyle-pills { gap: calc(var(--u) * 1); }
.fl-flyer .flb-contact.bstyle-pills .flb-contact-item { background: var(--panel); border: 1px solid var(--line); border-radius: 999px; padding: calc(var(--u) * .6) calc(var(--u) * 1.5); }
.fl-flyer .flb-contact.bstyle-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1); }
.fl-flyer .flb-contact.bstyle-grid .flb-contact-item { flex-direction: column; align-items: flex-start; gap: calc(var(--u) * .15); background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1) calc(var(--u) * 1.4); }
.fl-flyer .flb-section-title { font-family: var(--font-head); font-size: var(--f-sub); font-weight: 800; line-height: 1.15; margin: 0 0 calc(var(--u) * 1); }
.fl-flyer .flb-schedule { display: flex; flex-direction: column; gap: calc(var(--u) * 1.1); }
.fl-flyer .flb-schedule-row { display: grid; grid-template-columns: calc(var(--u) * 13) minmax(0, 1fr); gap: calc(var(--u) * 1.6); align-items: start; border-bottom: 1px dashed var(--line); padding-bottom: calc(var(--u) * .9); }
.fl-flyer .flb-schedule-time { font-weight: 900; color: var(--accent); font-size: var(--f-point); font-family: var(--font-head); line-height: 1.25; }
.fl-flyer .flb-schedule-label { font-size: var(--f-point); font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
.fl-flyer .flb-schedule-note { display: block; font-size: calc(var(--f-point) * .94); font-weight: 500; color: var(--muted); margin-top: calc(var(--u) * .2); }
.fl-flyer .flb-schedule.bstyle-timeline .flb-schedule-row { border-bottom: 0; border-left: calc(var(--u) * .35) solid var(--accent); padding: 0 0 0 calc(var(--u) * 1.8); }
.fl-flyer .flb-schedule.bstyle-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1.1); }
.fl-flyer .flb-schedule.bstyle-cards .flb-schedule-row { display: flex; flex-direction: column; gap: calc(var(--u) * .4); background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.2); }
.fl-flyer .flb-menu { display: flex; flex-direction: column; gap: calc(var(--u) * 1.1); }
.fl-flyer .flb-menu-row { display: flex; flex-direction: column; gap: calc(var(--u) * .15); border-bottom: 1px dotted var(--line); padding-bottom: calc(var(--u) * .8); }
.fl-flyer .flb-menu-top { display: flex; align-items: baseline; justify-content: space-between; gap: calc(var(--u) * 1.6); }
.fl-flyer .flb-menu-name { font-size: var(--f-point); font-weight: 800; line-height: 1.25; overflow-wrap: anywhere; }
.fl-flyer .flb-menu-price { flex: 0 0 auto; font-size: var(--f-point); font-weight: 900; color: var(--accent); font-family: var(--font-head); }
.fl-flyer .flb-menu-detail { font-size: calc(var(--f-point) * .94); color: var(--muted); line-height: 1.3; }
.fl-flyer .flb-menu.bstyle-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1); }
.fl-flyer .flb-menu.bstyle-cards .flb-menu-row { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.1); }
.fl-flyer .flb-menu.bstyle-two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * .8) calc(var(--u) * 2.4); }
/* List block (items with optional secondary notes) */
.fl-flyer .flb-list { display: flex; flex-direction: column; gap: calc(var(--u) * .8); }
.fl-flyer .flb-list-items { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--u) * .9); }
.fl-flyer .flb-list-items li { position: relative; padding-left: calc(var(--u) * 3.4); font-size: var(--f-point); font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
.fl-flyer .flb-list-main { display: block; }
.fl-flyer .flb-list-note { display: block; margin-top: calc(var(--u) * .15); font-size: calc(var(--f-point) * .94); font-weight: 500; color: var(--muted); line-height: 1.3; overflow-wrap: anywhere; }
.fl-flyer .flb-list.bstyle-bullets .flb-list-items li::before { content: ""; position: absolute; left: 0; top: .36em; width: calc(var(--u) * 1.5); height: calc(var(--u) * 1.5); border-radius: 35%; background: var(--accent); }
.fl-flyer .flb-list.bstyle-checks .flb-list-items li::before { content: "✓"; position: absolute; left: 0; top: 0; color: var(--accent); font-weight: 900; font-size: calc(var(--f-point) * 1.05); line-height: 1.15; }
.fl-flyer .flb-list.bstyle-numbers .flb-list-items { counter-reset: flbl; }
.fl-flyer .flb-list.bstyle-numbers .flb-list-items li { counter-increment: flbl; padding-left: calc(var(--u) * 4.4); }
.fl-flyer .flb-list.bstyle-numbers .flb-list-items li::before { content: counter(flbl) "."; position: absolute; left: 0; top: 0; color: var(--accent); font-weight: 900; }
.fl-flyer .flb-list.bstyle-two-col .flb-list-items { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * .8) calc(var(--u) * 2); }
.fl-flyer .flb-list.bstyle-two-col .flb-list-items li { font-size: calc(var(--f-point) * .95); padding-left: calc(var(--u) * 2.8); }
.fl-flyer .flb-list.bstyle-two-col .flb-list-items li::before { content: ""; position: absolute; left: 0; top: .4em; width: calc(var(--u) * 1.2); height: calc(var(--u) * 1.2); border-radius: 35%; background: var(--accent); }
.fl-flyer .flb-list.bstyle-cards .flb-list-items { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1); }
.fl-flyer .flb-list.bstyle-cards .flb-list-items li { padding: calc(var(--u) * 1.2); padding-left: calc(var(--u) * 1.2); background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); font-size: calc(var(--f-point) * .95); }
.fl-flyer .flb-list.bstyle-cards .flb-list-items li::before { display: none; }
/* Table block */
.fl-flyer .flb-table-wrap { min-width: 0; }
.fl-flyer .flb-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: calc(var(--f-point) * .95); line-height: 1.25; }
.fl-flyer .flb-table th, .fl-flyer .flb-table td { padding: calc(var(--u) * .7) calc(var(--u) * .8); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.fl-flyer .flb-table th { font-size: var(--f-fl); font-weight: 800; letter-spacing: .04em; text-transform: uppercase; line-height: 1.2; }
.fl-flyer .flb-table td { font-weight: 600; }
.fl-flyer .flb-table td:first-child { font-weight: 800; }
.fl-flyer .flb-table-wrap.bstyle-striped .flb-table thead th { background: var(--accent); color: var(--on-accent); border-bottom: 0; }
.fl-flyer .flb-table-wrap.bstyle-striped .flb-table th, .fl-flyer .flb-table-wrap.bstyle-striped .flb-table td { border-bottom: 1px solid var(--line); }
.fl-flyer .flb-table-wrap.bstyle-striped .flb-table tbody tr:nth-child(even) td { background: var(--soft); }
.fl-flyer .flb-table-wrap.bstyle-lined .flb-table thead th { color: var(--accent); border-bottom: calc(var(--u) * .24) solid var(--accent); }
.fl-flyer .flb-table-wrap.bstyle-lined .flb-table td { border-bottom: 1px dashed var(--line); }
.fl-flyer .flb-table-wrap.bstyle-boxed .flb-table { border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; background: var(--panel); }
.fl-flyer .flb-table-wrap.bstyle-boxed .flb-table thead th { background: var(--soft); color: var(--ink); }
.fl-flyer .flb-table-wrap.bstyle-boxed .flb-table th, .fl-flyer .flb-table-wrap.bstyle-boxed .flb-table td { border: 1px solid var(--line); }
.fl-flyer .flb-table-wrap.bstyle-cards .flb-table { border-collapse: separate; border-spacing: calc(var(--u) * .4); margin: calc(var(--u) * -.4); width: calc(100% + var(--u) * .8); }
.fl-flyer .flb-table-wrap.bstyle-cards .flb-table thead th { background: var(--accent); color: var(--on-accent); border-radius: calc(var(--u) * .7); }
.fl-flyer .flb-table-wrap.bstyle-cards .flb-table td { background: var(--panel); border: 1px solid var(--line); border-radius: calc(var(--u) * .7); }
/* Timetable block */
.fl-flyer .flb-timetable { min-width: 0; }
.fl-flyer .flb-tt { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: calc(var(--f-point) * .95); line-height: 1.2; }
.fl-flyer .flb-tt th, .fl-flyer .flb-tt td { padding: calc(var(--u) * .55) calc(var(--u) * .5); text-align: center; vertical-align: middle; overflow-wrap: anywhere; }
.fl-flyer .flb-tt thead th { font-size: var(--f-fl); font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
.fl-flyer .flb-tt .flb-tt-corner, .fl-flyer .flb-tt .flb-tt-time { width: calc(var(--u) * 11); text-align: left; }
.fl-flyer .flb-tt .flb-tt-time { font-weight: 900; color: var(--accent); font-family: var(--font-head); font-size: calc(var(--f-point) * .95); }
.fl-flyer .flb-tt td { font-weight: 600; }
.fl-flyer .flb-tt-empty { color: var(--muted); opacity: .7; }
.fl-flyer .flb-timetable.bstyle-grid .flb-tt th, .fl-flyer .flb-timetable.bstyle-grid .flb-tt td { border: 1px solid var(--line); }
.fl-flyer .flb-timetable.bstyle-grid .flb-tt thead th { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
.fl-flyer .flb-timetable.bstyle-striped .flb-tt thead th { color: var(--accent); border-bottom: calc(var(--u) * .22) solid var(--accent); }
.fl-flyer .flb-timetable.bstyle-striped .flb-tt tbody tr:nth-child(even) td, .fl-flyer .flb-timetable.bstyle-striped .flb-tt tbody tr:nth-child(even) th { background: var(--soft); }
.fl-flyer .flb-timetable.bstyle-striped .flb-tt td, .fl-flyer .flb-timetable.bstyle-striped .flb-tt tbody th { border-bottom: 1px solid var(--line); }
.fl-flyer .flb-timetable.bstyle-cards .flb-tt { border-collapse: separate; border-spacing: calc(var(--u) * .35); margin: calc(var(--u) * -.35); width: calc(100% + var(--u) * .7); }
.fl-flyer .flb-timetable.bstyle-cards .flb-tt thead th { background: var(--accent); color: var(--on-accent); border-radius: calc(var(--u) * .6); }
.fl-flyer .flb-timetable.bstyle-cards .flb-tt td, .fl-flyer .flb-timetable.bstyle-cards .flb-tt .flb-tt-time { background: var(--panel); border: 1px solid var(--line); border-radius: calc(var(--u) * .6); }
.fl-flyer .flb-quote { margin: 0; padding: calc(var(--u) * 1.4) 0; font-family: var(--font-head); }
.fl-flyer .flb-quote-text { font-size: var(--f-sub); font-weight: 600; line-height: 1.32; overflow-wrap: anywhere; }
.fl-flyer .flb-quote-by { display: block; margin-top: calc(var(--u) * .8); font-family: var(--font-body); font-size: var(--f-con); font-weight: 700; color: var(--muted); }
.fl-flyer .flb-quote.bstyle-bar { border-left: calc(var(--u) * .5) solid var(--accent); padding-left: calc(var(--u) * 2); }
.fl-flyer .flb-quote.bstyle-boxed { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.8) calc(var(--u) * 2); }
.fl-flyer .flb-divider { height: 0; border-top: calc(var(--u) * .16) solid var(--line); }
.fl-flyer .flb-divider.bstyle-dots { height: calc(var(--u) * .6); border: 0; background-image: radial-gradient(var(--accent) calc(var(--u) * .24), transparent calc(var(--u) * .26)); background-size: calc(var(--u) * 2.2) calc(var(--u) * .6); background-repeat: repeat-x; }
.fl-flyer .flb-divider.bstyle-thick { border-top: calc(var(--u) * .55) solid var(--accent); }
.fl-flyer .flb-divider.bstyle-accent { border-top: calc(var(--u) * .3) solid var(--accent); width: calc(var(--u) * 16); }
.fl-flyer .flb-divider.bstyle-space { height: calc(var(--u) * 1.2); border: 0; }
.fl-flyer .flb-footer { border-top: 1px solid var(--line); padding-top: calc(var(--u) * 1); font-size: var(--f-foot); color: var(--muted); line-height: 1.35; overflow-wrap: anywhere; }
.fl-flyer .flb-footer.bstyle-band { background: var(--soft); border-top: 0; padding: calc(var(--u) * 1.2) calc(var(--u) * 1.8); border-radius: var(--r); }
.fl-flyer .flb-footer.bstyle-line { border-top: calc(var(--u) * .2) solid var(--accent); }
/* Photo attribution - only when a licence requires it, very small at the very bottom */
.fl-flyer .fl-credit-line, .fl-flyer .flb-credit-line, .fl-flyer .fl-credit-inline { font-size: calc(var(--u) * 1.35); line-height: 1.2; color: var(--muted); opacity: .68; font-weight: 500; text-align: center; overflow-wrap: anywhere; padding-top: calc(var(--u) * .35); border: 0; }
.fl-flyer .fl-free-credit { position: absolute; left: calc(var(--u) * 1.2); right: calc(var(--u) * 1.2); bottom: calc(var(--u) * .5); z-index: 6; padding: 0; background: transparent; color: var(--muted); opacity: .7; font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif; font-size: calc(var(--u) * 1.25); font-weight: 500; line-height: 1.2; text-align: center; overflow-wrap: anywhere; }
/* Company / related-party logo (from CompanyProfile) */
.fl-flyer .fl-logo-row { display: flex; align-items: center; flex: 0 0 auto; width: 100%; }
.fl-flyer .fl-logo-row.fl-logo-footer { justify-content: flex-start; }
.fl-flyer .fl-logo-row.fl-logo-align-left, .fl-flyer .fl-free-logo.fl-logo-align-left { justify-content: flex-start; text-align: left; }
.fl-flyer .fl-logo-row.fl-logo-align-center { justify-content: center; }
.fl-flyer .fl-logo-row.fl-logo-align-right { justify-content: flex-end; }
.fl-flyer .fl-logo { display: block; width: auto; max-width: calc(var(--u) * 34); object-fit: contain; }
.fl-flyer .fl-logo-size-small .fl-logo { height: calc(var(--u) * 4.6); }
.fl-flyer .fl-logo-size-medium .fl-logo { height: calc(var(--u) * 6.4); }
.fl-flyer .fl-logo-size-large .fl-logo { height: calc(var(--u) * 8.2); }
.fl-flyer .fl-free-logo { position: absolute; z-index: 6; left: calc(var(--u) * 3.4); top: calc(var(--u) * 3.4); display: block; pointer-events: none; }
.fl-flyer .fl-free-logo.fl-logo-footer { top: auto; bottom: calc(var(--u) * 3.4); }
.fl-flyer .fl-free-logo.fl-logo-align-center { left: 50%; transform: translateX(-50%); }
.fl-flyer .fl-free-logo.fl-logo-align-right { left: auto; right: calc(var(--u) * 3.4); }
.fl-flyer .balign-center { text-align: center; }
.fl-flyer .balign-center .flb-headrow { justify-content: center; }
.fl-flyer .balign-center .flb-sub { margin-left: auto; margin-right: auto; }
.fl-flyer .balign-center .flb-offer, .fl-flyer .balign-center .flb-cta-text { align-items: center; }
.fl-flyer .balign-center .flb-cta { justify-content: center; }
.fl-flyer .balign-center .flb-points.bstyle-pills, .fl-flyer .balign-center .flb-facts.bstyle-chips { justify-content: center; }
.fl-flyer .balign-center .flb-image.bstyle-circle { margin-left: auto; margin-right: auto; }
.fl-flyer .balign-right { text-align: right; }
.fl-flyer .balign-right .flb-headrow { justify-content: flex-end; }
.fl-flyer .balign-right .flb-cta-text { align-items: flex-end; }

/* ── Bounded element style overrides (Phase B, preview + exports) ── */
.fl-flyer [data-fl-target].fl-ov-color,
.fl-flyer [data-fl-target].fl-ov-color * { color: var(--fl-ov-text) !important; }
.fl-flyer .flb.fl-ov-align-center { text-align: center; }
.fl-flyer .flb.fl-ov-align-center .flb-headrow { justify-content: center; }
.fl-flyer .flb.fl-ov-align-center .flb-sub { margin-left: auto; margin-right: auto; }
.fl-flyer .flb.fl-ov-align-center .flb-offer, .fl-flyer .flb.fl-ov-align-center .flb-cta-text { align-items: center; }
.fl-flyer .flb.fl-ov-align-center.flb-cta, .fl-flyer .flb.fl-ov-align-center .flb-cta { justify-content: center; }
.fl-flyer .flb.fl-ov-align-center .flb-points, .fl-flyer .flb.fl-ov-align-center .flb-cta-text { align-items: center; }
.fl-flyer .flb.fl-ov-align-center .flb-menu-top { justify-content: center; }
.fl-flyer .flb.fl-ov-align-right { text-align: right; }
.fl-flyer .flb.fl-ov-align-right .flb-headrow { justify-content: flex-end; }
.fl-flyer .flb.fl-ov-align-right .flb-sub { margin-left: auto; margin-right: 0; }
.fl-flyer .flb.fl-ov-align-right .flb-cta-text { align-items: flex-end; }
.fl-flyer .flb.fl-ov-align-right .flb-points { align-items: flex-end; }
.fl-flyer .flb.fl-ov-align-right .flb-menu-top { justify-content: flex-end; }
.fl-flyer [data-fl-target].fl-ov-align-center { text-align: center; }
.fl-flyer [data-fl-target].fl-ov-align-right { text-align: right; }
.fl-flyer .fl-facts.fl-ov-align-center, .fl-flyer .fl-contact.fl-ov-align-center, .fl-flyer .fl-links.fl-ov-align-center { justify-content: center; }
.fl-flyer .fl-facts.fl-ov-align-right, .fl-flyer .fl-contact.fl-ov-align-right, .fl-flyer .fl-links.fl-ov-align-right { justify-content: flex-end; }
.fl-flyer .fl-cta.fl-ov-align-center { justify-content: center; }
.fl-flyer .fl-cta.fl-ov-align-right { justify-content: flex-end; }
.fl-flyer .fl-points.fl-ov-align-center { align-items: center; }
.fl-flyer .fl-points.fl-ov-align-right { align-items: flex-end; }
.fl-flyer .fl-offer.fl-ov-align-center { align-items: center; }
.fl-flyer .fl-offer.fl-ov-align-right { align-items: flex-end; }
.fl-flyer .fl-ov-size-small { --fl-ov-scale: .9; }
.fl-flyer .fl-ov-size-large { --fl-ov-scale: 1.15; }
.fl-flyer .fl-ov-size-small .flb-headline, .fl-flyer .fl-ov-size-large .flb-headline { font-size: calc(var(--f-head) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-sub, .fl-flyer .fl-ov-size-small .flb-section-title, .fl-flyer .fl-ov-size-small .flb-quote-text, .fl-flyer .fl-ov-size-large .flb-sub, .fl-flyer .fl-ov-size-large .flb-section-title, .fl-flyer .fl-ov-size-large .flb-quote-text { font-size: calc(var(--f-sub) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-kicker, .fl-flyer .fl-ov-size-large .flb-kicker { font-size: calc(var(--f-kick) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-badge, .fl-flyer .fl-ov-size-large .flb-badge { font-size: calc(var(--f-badge) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-points li, .fl-flyer .fl-ov-size-small .flb-list-main, .fl-flyer .fl-ov-size-small .flb-schedule-time, .fl-flyer .fl-ov-size-small .flb-schedule-label, .fl-flyer .fl-ov-size-small .flb-menu-name, .fl-flyer .fl-ov-size-small .flb-menu-price, .fl-flyer .fl-ov-size-large .flb-points li, .fl-flyer .fl-ov-size-large .flb-list-main, .fl-flyer .fl-ov-size-large .flb-schedule-time, .fl-flyer .fl-ov-size-large .flb-schedule-label, .fl-flyer .fl-ov-size-large .flb-menu-name, .fl-flyer .fl-ov-size-large .flb-menu-price { font-size: calc(var(--f-point) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-list-note, .fl-flyer .fl-ov-size-small .flb-schedule-note, .fl-flyer .fl-ov-size-small .flb-menu-detail, .fl-flyer .fl-ov-size-large .flb-list-note, .fl-flyer .fl-ov-size-large .flb-schedule-note, .fl-flyer .fl-ov-size-large .flb-menu-detail { font-size: calc(var(--f-point) * .94 * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-table, .fl-flyer .fl-ov-size-small .flb-tt, .fl-flyer .fl-ov-size-small .flb-tt-time, .fl-flyer .fl-ov-size-large .flb-table, .fl-flyer .fl-ov-size-large .flb-tt, .fl-flyer .fl-ov-size-large .flb-tt-time { font-size: calc(var(--f-point) * .95 * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-table th, .fl-flyer .fl-ov-size-small .flb-tt thead th, .fl-flyer .fl-ov-size-small .flb-fact-l, .fl-flyer .fl-ov-size-small .flb-contact-l, .fl-flyer .fl-ov-size-small .flb-image figcaption, .fl-flyer .fl-ov-size-large .flb-table th, .fl-flyer .fl-ov-size-large .flb-tt thead th, .fl-flyer .fl-ov-size-large .flb-fact-l, .fl-flyer .fl-ov-size-large .flb-contact-l, .fl-flyer .fl-ov-size-large .flb-image figcaption { font-size: calc(var(--f-fl) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-fact-v, .fl-flyer .fl-ov-size-large .flb-fact-v { font-size: calc(var(--f-fv) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-offer-l, .fl-flyer .fl-ov-size-large .flb-offer-l { font-size: calc(var(--f-ol) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-offer-v, .fl-flyer .fl-ov-size-large .flb-offer-v { font-size: calc(var(--f-ov) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-offer-n, .fl-flyer .fl-ov-size-large .flb-offer-n { font-size: calc(var(--f-on) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-cta-label, .fl-flyer .fl-ov-size-large .flb-cta-label { font-size: calc(var(--f-cta) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-cta-detail, .fl-flyer .fl-ov-size-large .flb-cta-detail { font-size: calc(var(--f-ctad) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-cta-arrow, .fl-flyer .fl-ov-size-large .flb-cta-arrow { font-size: calc(var(--u) * 3.4 * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-contact, .fl-flyer .fl-ov-size-small .flb-quote-by, .fl-flyer .fl-ov-size-large .flb-contact, .fl-flyer .fl-ov-size-large .flb-quote-by { font-size: calc(var(--f-con) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-ov-size-small .flb-footer, .fl-flyer .fl-ov-size-large .flb-footer { font-size: calc(var(--f-foot) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-headline.fl-ov-size-small, .fl-flyer .fl-headline.fl-ov-size-large { font-size: calc(var(--f-head) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-sub.fl-ov-size-small, .fl-flyer .fl-sub.fl-ov-size-large { font-size: calc(var(--f-sub) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-kicker.fl-ov-size-small, .fl-flyer .fl-kicker.fl-ov-size-large { font-size: calc(var(--f-kick) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-badge.fl-ov-size-small, .fl-flyer .fl-badge.fl-ov-size-large { font-size: calc(var(--f-badge) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-points.fl-ov-size-small li, .fl-flyer .fl-points.fl-ov-size-large li { font-size: calc(var(--f-point) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-facts.fl-ov-size-small .fl-fact-l, .fl-flyer .fl-facts.fl-ov-size-large .fl-fact-l { font-size: calc(var(--f-fl) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-facts.fl-ov-size-small .fl-fact-v, .fl-flyer .fl-facts.fl-ov-size-large .fl-fact-v { font-size: calc(var(--f-fv) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-offer.fl-ov-size-small .fl-offer-label, .fl-flyer .fl-offer.fl-ov-size-large .fl-offer-label { font-size: calc(var(--f-ol) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-offer.fl-ov-size-small .fl-offer-value, .fl-flyer .fl-offer.fl-ov-size-large .fl-offer-value { font-size: calc(var(--f-ov) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-offer.fl-ov-size-small .fl-offer-note, .fl-flyer .fl-offer.fl-ov-size-large .fl-offer-note { font-size: calc(var(--f-on) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-cta.fl-ov-size-small .fl-cta-label, .fl-flyer .fl-cta.fl-ov-size-large .fl-cta-label { font-size: calc(var(--f-cta) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-cta.fl-ov-size-small .fl-cta-detail, .fl-flyer .fl-cta.fl-ov-size-large .fl-cta-detail { font-size: calc(var(--f-ctad) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-cta.fl-ov-size-small .fl-cta-arrow, .fl-flyer .fl-cta.fl-ov-size-large .fl-cta-arrow { font-size: calc(var(--u) * 3.6 * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-links.fl-ov-size-small .fl-link, .fl-flyer .fl-links.fl-ov-size-large .fl-link { font-size: calc(var(--f-con) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-contact.fl-ov-size-small, .fl-flyer .fl-contact.fl-ov-size-large { font-size: calc(var(--f-con) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-contact.fl-ov-size-small .fl-contact-l, .fl-flyer .fl-contact.fl-ov-size-large .fl-contact-l { font-size: calc(var(--f-fl) * var(--fl-ov-scale)) !important; }
.fl-flyer .fl-footer.fl-ov-size-small, .fl-flyer .fl-footer.fl-ov-size-large { font-size: calc(var(--f-foot) * var(--fl-ov-scale)) !important; }
`;
FLYER_CSS = FLYER_CSS + '\n' + FLYER_EXTRA_CSS;
var BLOCK_LAYOUT_CSS = `
/* ── Block composition layouts (structured block designs) ── */
.fl-flyer.layout-bento .fl-inner.fl-blocks,
.fl-flyer.layout-split .fl-inner.fl-blocks,
.fl-flyer.layout-mirror .fl-inner.fl-blocks,
.fl-flyer.layout-sidebar-left .fl-inner.fl-blocks,
.fl-flyer.layout-sidebar-right .fl-inner.fl-blocks,
.fl-flyer.layout-magazine .fl-inner.fl-blocks,
.fl-flyer.layout-ticket .fl-inner.fl-blocks,
.fl-flyer.layout-mosaic .fl-inner.fl-blocks,
.fl-flyer.layout-ribbon .fl-inner.fl-blocks,
.fl-flyer.layout-frame .fl-inner.fl-blocks,
.fl-flyer.layout-diagonal .fl-inner.fl-blocks,
.fl-flyer.layout-stagger .fl-inner.fl-blocks,
.fl-flyer.layout-columns .fl-inner.fl-blocks,
.fl-flyer.layout-layered .fl-inner.fl-blocks,
.fl-flyer.layout-corner .fl-inner.fl-blocks,
.fl-flyer.layout-banner .fl-inner.fl-blocks {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-rows: auto;
  grid-auto-flow: row dense;
  align-content: start;
  justify-content: stretch;
  column-gap: var(--gap);
  row-gap: var(--gap);
}
.fl-flyer[class*="layout-"] .fl-inner.fl-blocks > .fl-logo-row,
.fl-flyer[class*="layout-"] .fl-inner.fl-blocks > .flb-credit-line,
.fl-flyer[class*="layout-"] .fl-inner.fl-blocks > .flb-footer,
.fl-flyer[class*="layout-"] .fl-inner.fl-blocks > .flb-divider {
  grid-column: 1 / -1;
}

/* Auto / stack */
.fl-flyer.layout-stack .fl-inner.fl-blocks { display: flex; flex-direction: column; justify-content: space-between; gap: calc(var(--u) * 2); }

/* Bento grid */
.fl-flyer.layout-bento .flb-hero { grid-column: span 7; }
.fl-flyer.layout-bento.no-img .flb-hero { grid-column: span 12; }
.fl-flyer.layout-bento .flb-image { grid-column: span 5; }
.fl-flyer.layout-bento .flb-points,
.fl-flyer.layout-bento .flb-list { grid-column: span 7; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.4); }
.fl-flyer.layout-bento .flb-facts,
.fl-flyer.layout-bento .flb-offer,
.fl-flyer.layout-bento .flb-cta,
.fl-flyer.layout-bento .flb-contact,
.fl-flyer.layout-bento .flb-quote { grid-column: span 5; }
.fl-flyer.layout-bento .flb-table-wrap,
.fl-flyer.layout-bento .flb-timetable,
.fl-flyer.layout-bento .flb-menu,
.fl-flyer.layout-bento .flb-schedule { grid-column: span 12; }

/* Split feature */
.fl-flyer.layout-split .flb-hero { grid-column: span 12; }
.fl-flyer.layout-split .flb-image { grid-column: span 6; }
.fl-flyer.layout-split .flb-points,
.fl-flyer.layout-split .flb-list { grid-column: span 6; }
.fl-flyer.layout-split .flb-facts,
.fl-flyer.layout-split .flb-offer,
.fl-flyer.layout-split .flb-quote,
.fl-flyer.layout-split .flb-cta,
.fl-flyer.layout-split .flb-contact { grid-column: span 6; }
.fl-flyer.layout-split .flb-table-wrap,
.fl-flyer.layout-split .flb-timetable,
.fl-flyer.layout-split .flb-menu,
.fl-flyer.layout-split .flb-schedule { grid-column: span 12; }

/* Mirrored split */
.fl-flyer.layout-mirror .fl-inner.fl-blocks { direction: rtl; }
.fl-flyer.layout-mirror .fl-inner.fl-blocks > * { direction: ltr; }
.fl-flyer.layout-mirror .flb-hero { grid-column: span 12; }
.fl-flyer.layout-mirror .flb-image,
.fl-flyer.layout-mirror .flb-points,
.fl-flyer.layout-mirror .flb-list,
.fl-flyer.layout-mirror .flb-facts,
.fl-flyer.layout-mirror .flb-offer,
.fl-flyer.layout-mirror .flb-quote,
.fl-flyer.layout-mirror .flb-cta,
.fl-flyer.layout-mirror .flb-contact { grid-column: span 6; }
.fl-flyer.layout-mirror .flb-table-wrap,
.fl-flyer.layout-mirror .flb-timetable,
.fl-flyer.layout-mirror .flb-menu,
.fl-flyer.layout-mirror .flb-schedule { grid-column: span 12; }

/* Side rails */
.fl-flyer.layout-sidebar-left .flb-hero,
.fl-flyer.layout-sidebar-left .flb-image,
.fl-flyer.layout-sidebar-left .flb-points,
.fl-flyer.layout-sidebar-left .flb-list,
.fl-flyer.layout-sidebar-left .flb-table-wrap,
.fl-flyer.layout-sidebar-left .flb-timetable,
.fl-flyer.layout-sidebar-left .flb-menu,
.fl-flyer.layout-sidebar-left .flb-schedule,
.fl-flyer.layout-sidebar-left .flb-quote { grid-column: 5 / -1; }
.fl-flyer.layout-sidebar-left .flb-facts,
.fl-flyer.layout-sidebar-left .flb-offer,
.fl-flyer.layout-sidebar-left .flb-cta,
.fl-flyer.layout-sidebar-left .flb-contact { grid-column: 1 / span 4; }
.fl-flyer.layout-sidebar-right .flb-hero,
.fl-flyer.layout-sidebar-right .flb-image,
.fl-flyer.layout-sidebar-right .flb-points,
.fl-flyer.layout-sidebar-right .flb-list,
.fl-flyer.layout-sidebar-right .flb-table-wrap,
.fl-flyer.layout-sidebar-right .flb-timetable,
.fl-flyer.layout-sidebar-right .flb-menu,
.fl-flyer.layout-sidebar-right .flb-schedule,
.fl-flyer.layout-sidebar-right .flb-quote { grid-column: 1 / span 8; }
.fl-flyer.layout-sidebar-right .flb-facts,
.fl-flyer.layout-sidebar-right .flb-offer,
.fl-flyer.layout-sidebar-right .flb-cta,
.fl-flyer.layout-sidebar-right .flb-contact { grid-column: 9 / -1; }

/* Magazine spread */
.fl-flyer.layout-magazine .flb-hero { grid-column: span 12; }
.fl-flyer.layout-magazine .flb-image { grid-column: span 6; }
.fl-flyer.layout-magazine .flb-points,
.fl-flyer.layout-magazine .flb-list { grid-column: span 6; }
.fl-flyer.layout-magazine .flb-facts { grid-column: span 12; }
.fl-flyer.layout-magazine .flb-offer,
.fl-flyer.layout-magazine .flb-cta,
.fl-flyer.layout-magazine .flb-contact,
.fl-flyer.layout-magazine .flb-quote { grid-column: span 4; }
.fl-flyer.layout-magazine .flb-table-wrap,
.fl-flyer.layout-magazine .flb-timetable,
.fl-flyer.layout-magazine .flb-menu,
.fl-flyer.layout-magazine .flb-schedule { grid-column: span 12; }

/* Poster composition */
.fl-flyer.layout-poster .fl-inner.fl-blocks { display: flex; flex-direction: column; justify-content: space-between; gap: calc(var(--u) * 1.8); }
.fl-flyer.layout-poster .flb-hero { text-align: center; }
.fl-flyer.layout-poster .flb-hero .flb-headrow { justify-content: center; }
.fl-flyer.layout-poster .flb-sub { margin-left: auto; margin-right: auto; }
.fl-flyer.layout-poster .flb-image { border-radius: calc(var(--u) * .6); border: calc(var(--u) * .4) solid var(--panel); }
.fl-flyer.layout-poster .flb-points,
.fl-flyer.layout-poster .flb-list { width: 86%; margin-left: auto; margin-right: auto; }
.fl-flyer.layout-poster .flb-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding: calc(var(--u) * 1.1) 0; }
.fl-flyer.layout-poster .flb-fact { background: transparent; border: 0; border-radius: 0; padding: 0; text-align: center; align-items: center; }
.fl-flyer.layout-poster .flb-offer { align-items: center; text-align: center; border-top: calc(var(--u) * .28) solid var(--line); border-bottom: calc(var(--u) * .28) solid var(--line); padding: calc(var(--u) * 1) 0; }
.fl-flyer.layout-poster .flb-contact { justify-content: center; }
.fl-flyer.layout-poster .fl-footer { text-align: center; }
.fl-flyer.layout-poster .fl-inner.fl-blocks .flb-cta { justify-content: center; border-radius: calc(var(--u) * .8); background: var(--accent); color: var(--on-accent); }
.fl-flyer.layout-poster .fl-inner.fl-blocks .flb-cta .flb-cta-label { color: var(--on-accent); }

/* Ticket grid */
.fl-flyer.layout-ticket .flb-hero { grid-column: span 7; }
.fl-flyer.layout-ticket .flb-image { grid-column: span 5; }
.fl-flyer.layout-ticket .flb-offer { grid-column: span 5; }
.fl-flyer.layout-ticket .flb-points,
.fl-flyer.layout-ticket .flb-list { grid-column: span 12; }
.fl-flyer.layout-ticket .flb-facts { grid-column: span 7; }
.fl-flyer.layout-ticket .flb-contact,
.fl-flyer.layout-ticket .flb-quote { grid-column: span 5; }
.fl-flyer.layout-ticket .flb-table-wrap,
.fl-flyer.layout-ticket .flb-timetable,
.fl-flyer.layout-ticket .flb-menu,
.fl-flyer.layout-ticket .flb-schedule { grid-column: span 12; }
.fl-flyer.layout-ticket .flb-cta { grid-column: span 12; }

/* Mosaic cards */
.fl-flyer.layout-mosaic .flb-hero { grid-column: span 12; }
.fl-flyer.layout-mosaic .flb-image { grid-column: span 7; }
.fl-flyer.layout-mosaic .flb-points,
.fl-flyer.layout-mosaic .flb-list { grid-column: span 5; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.2); }
.fl-flyer.layout-mosaic .flb-facts { grid-column: span 6; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.2); }
.fl-flyer.layout-mosaic .flb-offer,
.fl-flyer.layout-mosaic .flb-quote,
.fl-flyer.layout-mosaic .flb-cta,
.fl-flyer.layout-mosaic .flb-contact { grid-column: span 6; }
.fl-flyer.layout-mosaic .flb-table-wrap,
.fl-flyer.layout-mosaic .flb-timetable,
.fl-flyer.layout-mosaic .flb-menu,
.fl-flyer.layout-mosaic .flb-schedule { grid-column: span 12; }

/* Ribbon banner */
.fl-flyer.layout-ribbon .flb-hero { grid-column: span 12; background: var(--accent); color: var(--on-accent); border-radius: var(--r); padding: calc(var(--u) * 2.4) calc(var(--u) * 3); }
.fl-flyer.layout-ribbon .flb-hero .flb-headline,
.fl-flyer.layout-ribbon .flb-hero .flb-sub,
.fl-flyer.layout-ribbon .flb-hero .flb-kicker { color: var(--on-accent); }
.fl-flyer.layout-ribbon .flb-hero .flb-sub { opacity: .92; }
.fl-flyer.layout-ribbon .flb-hero .fl-hl { background: var(--on-accent); color: var(--accent); padding: 0 calc(var(--u) * .5); border-radius: calc(var(--u) * .7); }
.fl-flyer.layout-ribbon .flb-hero .flb-badge { background: var(--on-accent); color: var(--accent); }
.fl-flyer.layout-ribbon .flb-image { grid-column: span 6; }
.fl-flyer.layout-ribbon .flb-points,
.fl-flyer.layout-ribbon .flb-list { grid-column: span 6; }
.fl-flyer.layout-ribbon.no-img .flb-points,
.fl-flyer.layout-ribbon.no-img .flb-list { grid-column: span 12; }
.fl-flyer.layout-ribbon .flb-facts { grid-column: span 12; }
.fl-flyer.layout-ribbon .flb-offer,
.fl-flyer.layout-ribbon .flb-cta,
.fl-flyer.layout-ribbon .flb-contact,
.fl-flyer.layout-ribbon .flb-quote { grid-column: span 6; }
.fl-flyer.layout-ribbon .flb-table-wrap,
.fl-flyer.layout-ribbon .flb-timetable,
.fl-flyer.layout-ribbon .flb-menu,
.fl-flyer.layout-ribbon .flb-schedule { grid-column: span 12; }

/* Framed gallery */
.fl-flyer.layout-frame .fl-inner.fl-blocks { border: calc(var(--u) * .42) solid var(--ink); border-radius: calc(var(--u) * 1.4); }
.fl-flyer.layout-frame .flb-hero { grid-column: span 7; }
.fl-flyer.layout-frame .flb-image { grid-column: span 5; }
.fl-flyer.layout-frame .flb-points,
.fl-flyer.layout-frame .flb-list,
.fl-flyer.layout-frame .flb-facts,
.fl-flyer.layout-frame .flb-offer,
.fl-flyer.layout-frame .flb-quote,
.fl-flyer.layout-frame .flb-cta,
.fl-flyer.layout-frame .flb-contact { grid-column: span 6; }
.fl-flyer.layout-frame .flb-table-wrap,
.fl-flyer.layout-frame .flb-timetable,
.fl-flyer.layout-frame .flb-menu,
.fl-flyer.layout-frame .flb-schedule { grid-column: span 12; }

/* Diagonal energy */
.fl-flyer.layout-diagonal .fl-inner.fl-blocks { position: relative; }
.fl-flyer.layout-diagonal .fl-inner.fl-blocks::before { content: ""; position: absolute; z-index: -1; left: calc(var(--pad) * -1); right: calc(var(--pad) * -1); top: 20%; height: 36%; background: var(--soft); clip-path: polygon(0 18%, 100% 0, 100% 82%, 0 100%); transform: rotate(-2deg); pointer-events: none; }
.fl-flyer.layout-diagonal .flb-hero { grid-column: span 9; }
.fl-flyer.layout-diagonal .flb-image { grid-column: span 8; }
.fl-flyer.layout-diagonal .flb-points,
.fl-flyer.layout-diagonal .flb-list { grid-column: span 7; }
.fl-flyer.layout-diagonal .flb-facts,
.fl-flyer.layout-diagonal .flb-quote { grid-column: span 6; }
.fl-flyer.layout-diagonal .flb-offer,
.fl-flyer.layout-diagonal .flb-contact { grid-column: span 5; }
.fl-flyer.layout-diagonal .flb-cta { grid-column: span 9; }
.fl-flyer.layout-diagonal .flb-table-wrap,
.fl-flyer.layout-diagonal .flb-timetable,
.fl-flyer.layout-diagonal .flb-menu,
.fl-flyer.layout-diagonal .flb-schedule { grid-column: span 12; }

/* Staggered spans */
.fl-flyer.layout-stagger .flb-hero { grid-column: span 10; }
.fl-flyer.layout-stagger .flb-image { grid-column: span 7; }
.fl-flyer.layout-stagger .flb-points,
.fl-flyer.layout-stagger .flb-list { grid-column: span 6; }
.fl-flyer.layout-stagger .flb-facts,
.fl-flyer.layout-stagger .flb-offer,
.fl-flyer.layout-stagger .flb-quote,
.fl-flyer.layout-stagger .flb-contact { grid-column: span 5; }
.fl-flyer.layout-stagger .flb-cta { grid-column: span 7; }
.fl-flyer.layout-stagger .flb-table-wrap,
.fl-flyer.layout-stagger .flb-timetable,
.fl-flyer.layout-stagger .flb-menu,
.fl-flyer.layout-stagger .flb-schedule { grid-column: span 12; }

/* Three-column editorial */
.fl-flyer.layout-columns .flb-hero { grid-column: 1 / -1; }
.fl-flyer.layout-columns .flb-image { grid-column: span 4; }
.fl-flyer.layout-columns .flb-points,
.fl-flyer.layout-columns .flb-list,
.fl-flyer.layout-columns .flb-facts,
.fl-flyer.layout-columns .flb-offer,
.fl-flyer.layout-columns .flb-quote,
.fl-flyer.layout-columns .flb-contact { grid-column: span 4; }
.fl-flyer.layout-columns .flb-cta { grid-column: 1 / -1; }
.fl-flyer.layout-columns .flb-table-wrap,
.fl-flyer.layout-columns .flb-timetable,
.fl-flyer.layout-columns .flb-menu,
.fl-flyer.layout-columns .flb-schedule { grid-column: span 8; }

/* Layered offsets */
.fl-flyer.layout-layered .flb-hero { grid-column: span 9; }
.fl-flyer.layout-layered .flb-image { grid-column: span 7; border-radius: var(--r); box-shadow: calc(var(--u) * 1) calc(var(--u) * 1) 0 var(--soft); }
.fl-flyer.layout-layered .flb-points,
.fl-flyer.layout-layered .flb-list { grid-column: span 5; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: calc(var(--u) * 1.3); box-shadow: calc(var(--u) * .7) calc(var(--u) * .7) 0 var(--soft); }
.fl-flyer.layout-layered .flb-facts { grid-column: span 6; }
.fl-flyer.layout-layered .flb-offer,
.fl-flyer.layout-layered .flb-cta { grid-column: span 6; }
.fl-flyer.layout-layered .flb-quote { grid-column: span 5; }
.fl-flyer.layout-layered .flb-contact { grid-column: span 6; }
.fl-flyer.layout-layered .flb-table-wrap,
.fl-flyer.layout-layered .flb-timetable,
.fl-flyer.layout-layered .flb-menu,
.fl-flyer.layout-layered .flb-schedule { grid-column: span 12; }

/* Spotlight centre */
.fl-flyer.layout-spotlight .fl-inner.fl-blocks { display: flex; flex-direction: column; align-items: center; text-align: center; justify-content: space-between; gap: calc(var(--u) * 1.8); background: radial-gradient(circle at 50% 16%, var(--soft) 0%, transparent 55%); }
.fl-flyer.layout-spotlight .flb-hero,
.fl-flyer.layout-spotlight .flb-points,
.fl-flyer.layout-spotlight .flb-list,
.fl-flyer.layout-spotlight .flb-facts,
.fl-flyer.layout-spotlight .flb-offer,
.fl-flyer.layout-spotlight .flb-cta,
.fl-flyer.layout-spotlight .flb-contact,
.fl-flyer.layout-spotlight .flb-quote,
.fl-flyer.layout-spotlight .flb-table-wrap,
.fl-flyer.layout-spotlight .flb-timetable,
.fl-flyer.layout-spotlight .flb-menu,
.fl-flyer.layout-spotlight .flb-schedule,
.fl-flyer.layout-spotlight .flb-footer { width: 100%; }
.fl-flyer.layout-spotlight .flb-hero .flb-headrow { justify-content: center; }
.fl-flyer.layout-spotlight .flb-sub { margin-left: auto; margin-right: auto; }
.fl-flyer.layout-spotlight .fl-inner.fl-blocks .flb-image { width: 48%; height: auto; aspect-ratio: 1 / 1; border-radius: 50%; border: calc(var(--u) * .5) solid var(--panel); box-shadow: 0 calc(var(--u) * 1.2) calc(var(--u) * 3.2) rgba(0, 0, 0, .16); margin-left: auto; margin-right: auto; }
.fl-flyer.layout-spotlight .flb-image img { border-radius: 50%; }
.fl-flyer.layout-spotlight .flb-points { text-align: left; width: 82%; }
.fl-flyer.layout-spotlight .flb-facts { justify-content: center; }
.fl-flyer.layout-spotlight .flb-fact { align-items: center; text-align: center; background: transparent; border: 0; border-radius: 0; padding-left: calc(var(--u) * 1.2); padding-right: calc(var(--u) * 1.2); }
.fl-flyer.layout-spotlight .flb-offer { align-items: center; }
.fl-flyer.layout-spotlight .fl-inner.fl-blocks .flb-cta { justify-content: center; border-radius: 999px; background: var(--accent); color: var(--on-accent); }
.fl-flyer.layout-spotlight .fl-inner.fl-blocks .flb-cta .flb-cta-label { color: var(--on-accent); }
.fl-flyer.layout-spotlight .flb-contact { justify-content: center; }
.fl-flyer.layout-spotlight .flb-footer { text-align: center; }

/* Corner poster */
.fl-flyer.layout-corner .fl-inner.fl-blocks { position: relative; }
.fl-flyer.layout-corner .fl-inner.fl-blocks::before { content: ""; position: absolute; z-index: -1; top: 0; right: 0; width: 44%; height: 32%; background: var(--soft); clip-path: polygon(100% 0, 100% 100%, 0 0); pointer-events: none; }
.fl-flyer.layout-corner .flb-hero { grid-column: span 7; }
.fl-flyer.layout-corner .flb-offer { grid-column: span 5; }
.fl-flyer.layout-corner .flb-image { grid-column: span 7; }
.fl-flyer.layout-corner .flb-points,
.fl-flyer.layout-corner .flb-list { grid-column: span 6; }
.fl-flyer.layout-corner .flb-facts,
.fl-flyer.layout-corner .flb-contact,
.fl-flyer.layout-corner .flb-quote { grid-column: span 5; }
.fl-flyer.layout-corner .flb-cta { grid-column: span 7; }
.fl-flyer.layout-corner .flb-table-wrap,
.fl-flyer.layout-corner .flb-timetable,
.fl-flyer.layout-corner .flb-menu,
.fl-flyer.layout-corner .flb-schedule { grid-column: span 12; }

/* Banner rows */
.fl-flyer.layout-banner .flb-hero { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: calc(var(--u) * .8) calc(var(--u) * 2.2); }
.fl-flyer.layout-banner .flb-hero .flb-headrow { flex: 0 0 100%; margin-bottom: 0; }
.fl-flyer.layout-banner .flb-hero .flb-headline { flex: 1 1 56%; }
.fl-flyer.layout-banner .flb-hero .flb-sub { flex: 1 1 32%; margin: 0; }
.fl-flyer.layout-banner .flb-image { grid-column: span 5; }
.fl-flyer.layout-banner .flb-points,
.fl-flyer.layout-banner .flb-list { grid-column: span 7; }
.fl-flyer.layout-banner .flb-facts { grid-column: span 12; }
.fl-flyer.layout-banner .flb-offer { grid-column: span 5; }
.fl-flyer.layout-banner .flb-cta { grid-column: span 7; }
.fl-flyer.layout-banner .flb-contact,
.fl-flyer.layout-banner .flb-quote { grid-column: span 6; }
.fl-flyer.layout-banner .flb-table-wrap,
.fl-flyer.layout-banner .flb-timetable,
.fl-flyer.layout-banner .flb-menu,
.fl-flyer.layout-banner .flb-schedule { grid-column: span 12; }

/* Minimal lines */
.fl-flyer.layout-minimal .fl-inner.fl-blocks { display: flex; flex-direction: column; justify-content: space-between; gap: calc(var(--u) * 2.2); }
.fl-flyer.layout-minimal .flb-hero { border-top: calc(var(--u) * .3) solid var(--ink); padding-top: calc(var(--u) * 1.8); }
.fl-flyer.layout-minimal .flb-hero .flb-headline { font-weight: 700; letter-spacing: -.03em; }
.fl-flyer.layout-minimal .flb-points,
.fl-flyer.layout-minimal .flb-list { width: 82%; margin-left: auto; }
.fl-flyer.layout-minimal .flb-facts { width: 82%; margin-left: auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 1); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding: calc(var(--u) * 1) 0; }
.fl-flyer.layout-minimal .flb-fact { background: transparent; border: 0; border-radius: 0; padding: 0; }
.fl-flyer.layout-minimal .flb-offer { width: 58%; margin-left: auto; align-items: flex-end; text-align: right; }
.fl-flyer.layout-minimal .fl-inner.fl-blocks .flb-cta { background: transparent; color: var(--ink); border-top: calc(var(--u) * .28) solid var(--ink); border-bottom: 1px solid var(--line); border-radius: 0; padding: calc(var(--u) * 1.3) 0; }
.fl-flyer.layout-minimal .fl-inner.fl-blocks .flb-cta .flb-cta-label { color: var(--ink); }
.fl-flyer.layout-minimal .flb-footer { border-top: 0; padding-top: 0; }

/* Compact grids for square and wide canvases */
.fl-flyer.shape-square .fl-inner.fl-blocks,
.fl-flyer.shape-wide .fl-inner.fl-blocks { column-gap: calc(var(--u) * 1.3); row-gap: calc(var(--u) * 1.1); }
.fl-flyer.shape-wide .fl-inner.fl-blocks { column-gap: calc(var(--u) * 1); row-gap: calc(var(--u) * .8); }
.fl-flyer.shape-square.layout-bento .flb-points,
.fl-flyer.shape-square.layout-bento .flb-list,
.fl-flyer.shape-square.layout-mosaic .flb-points,
.fl-flyer.shape-square.layout-mosaic .flb-list,
.fl-flyer.shape-square.layout-mosaic .flb-facts,
.fl-flyer.shape-square.layout-layered .flb-points,
.fl-flyer.shape-square.layout-layered .flb-list { padding: calc(var(--u) * .9); }
.fl-flyer.shape-wide.layout-bento .flb-points,
.fl-flyer.shape-wide.layout-bento .flb-list,
.fl-flyer.shape-wide.layout-mosaic .flb-points,
.fl-flyer.shape-wide.layout-mosaic .flb-list,
.fl-flyer.shape-wide.layout-mosaic .flb-facts,
.fl-flyer.shape-wide.layout-layered .flb-points,
.fl-flyer.shape-wide.layout-layered .flb-list { padding: calc(var(--u) * .55) calc(var(--u) * .8); }
.fl-flyer.shape-wide.layout-ribbon .flb-hero { padding: calc(var(--u) * 1.1) calc(var(--u) * 1.7); }
.fl-flyer.shape-square.layout-ribbon .flb-hero { padding: calc(var(--u) * 1.5) calc(var(--u) * 2); }
.fl-flyer.shape-wide.layout-poster .flb-facts,
.fl-flyer.shape-wide.layout-poster .flb-offer { padding: calc(var(--u) * .55) 0; }
.fl-flyer.shape-wide.layout-spotlight .fl-inner.fl-blocks .flb-image { width: 32%; }
.fl-flyer.shape-wide.layout-spotlight .flb-points { width: 90%; }
.fl-flyer.shape-wide.layout-columns .flb-table-wrap,
.fl-flyer.shape-wide.layout-columns .flb-timetable,
.fl-flyer.shape-wide.layout-columns .flb-menu,
.fl-flyer.shape-wide.layout-columns .flb-schedule { grid-column: span 10; }

/* Compact screen portrait rules (Instagram portrait and other tall screens) */
.fl-flyer.kind-screen.shape-tall .fl-inner.fl-blocks { column-gap: calc(var(--u) * 1.4); row-gap: calc(var(--u) * 1.1); }
.fl-flyer.kind-screen.shape-tall .fl-inner.fl-blocks .flb-image { height: calc(var(--u) * 17); }
.fl-flyer.kind-screen.shape-tall .fl-inner.fl-blocks .flb-image.bstyle-polaroid { height: auto; padding: calc(var(--u) * .8) calc(var(--u) * .8) calc(var(--u) * 1.8); }
.fl-flyer.kind-screen.shape-tall .fl-inner.fl-blocks .flb-image.bstyle-polaroid img { height: calc(var(--u) * 15); }
.fl-flyer.kind-screen.shape-tall.layout-poster .fl-inner.fl-blocks,
.fl-flyer.kind-screen.shape-tall.layout-minimal .fl-inner.fl-blocks { gap: calc(var(--u) * 1.1); }
.fl-flyer.kind-screen.shape-tall.layout-poster .flb-hero { padding: 0; }
.fl-flyer.kind-screen.shape-tall.layout-poster .flb-points { width: 94%; }
.fl-flyer.kind-screen.shape-tall.layout-poster .flb-facts,
.fl-flyer.kind-screen.shape-tall.layout-poster .flb-offer { padding: calc(var(--u) * .55) 0; }
.fl-flyer.kind-screen.shape-tall.layout-bento .flb-points,
.fl-flyer.kind-screen.shape-tall.layout-bento .flb-list,
.fl-flyer.kind-screen.shape-tall.layout-mosaic .flb-points,
.fl-flyer.kind-screen.shape-tall.layout-mosaic .flb-list,
.fl-flyer.kind-screen.shape-tall.layout-mosaic .flb-facts,
.fl-flyer.kind-screen.shape-tall.layout-layered .flb-points,
.fl-flyer.kind-screen.shape-tall.layout-layered .flb-list { padding: calc(var(--u) * .9); }
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-hero { padding-top: calc(var(--u) * 1); }
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-points,
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-list,
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-facts { width: 92%; }
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-offer { width: 74%; }
.fl-flyer.kind-screen.shape-tall.layout-minimal .fl-inner.fl-blocks .flb-cta { padding: calc(var(--u) * .8) 0; }
.fl-flyer.kind-screen.shape-tall.layout-spotlight .fl-inner.fl-blocks { gap: calc(var(--u) * 1.1); }
.fl-flyer.kind-screen.shape-tall.layout-spotlight .fl-inner.fl-blocks .flb-image { width: 18%; height: auto; }
.fl-flyer.kind-screen.shape-tall.layout-spotlight .flb-points { width: 92%; }

/* Compact screen square rules */
.fl-flyer.kind-screen.shape-square .fl-inner.fl-blocks .flb-image { height: calc(var(--u) * 17); }
.fl-flyer.kind-screen.shape-square .fl-inner.fl-blocks .flb-image.bstyle-polaroid { height: auto; padding: calc(var(--u) * .8) calc(var(--u) * .8) calc(var(--u) * 1.8); }
.fl-flyer.kind-screen.shape-square .fl-inner.fl-blocks .flb-image.bstyle-polaroid img { height: calc(var(--u) * 15); }
.fl-flyer.kind-screen.shape-square.layout-poster .flb-hero { padding: 0; }
.fl-flyer.kind-screen.shape-square.layout-poster .flb-points { width: 96%; }
.fl-flyer.kind-screen.shape-square.layout-poster .flb-facts,
.fl-flyer.kind-screen.shape-square.layout-poster .flb-offer { padding: calc(var(--u) * .5) 0; }
.fl-flyer.kind-screen.shape-square.layout-minimal .fl-inner.fl-blocks { gap: calc(var(--u) * 1.1); }
.fl-flyer.kind-screen.shape-square.layout-minimal .flb-points,
.fl-flyer.kind-screen.shape-square.layout-minimal .flb-list,
.fl-flyer.kind-screen.shape-square.layout-minimal .flb-facts { width: 92%; }
.fl-flyer.kind-screen.shape-square.layout-minimal .flb-offer { width: 72%; }
.fl-flyer.kind-screen.shape-square.layout-spotlight .fl-inner.fl-blocks .flb-image { width: 20%; height: auto; }
.fl-flyer.kind-screen.shape-square.layout-spotlight .flb-points { width: 92%; }
.fl-flyer.kind-screen.shape-square.layout-spotlight .flb-facts { gap: calc(var(--u) * .6); }

/* Compact wide rules */
.fl-flyer.shape-wide.layout-minimal .fl-inner.fl-blocks { gap: calc(var(--u) * 1); }
.fl-flyer.shape-wide.layout-minimal .flb-hero { padding-top: calc(var(--u) * .8); }
.fl-flyer.shape-wide.layout-minimal .flb-points,
.fl-flyer.shape-wide.layout-minimal .flb-list,
.fl-flyer.shape-wide.layout-minimal .flb-facts { width: 100%; }
.fl-flyer.shape-wide.layout-minimal .flb-offer { width: 72%; }
.fl-flyer.shape-wide.layout-minimal .fl-inner.fl-blocks .flb-cta { padding: calc(var(--u) * .7) 0; }
.fl-flyer.shape-wide.layout-poster .fl-inner.fl-blocks { gap: calc(var(--u) * .8); }

/* Second-pass compaction for dense screen layouts */
.fl-flyer.kind-screen.shape-tall.layout-diagonal .flb-hero { grid-column: span 12; }
.fl-flyer.kind-screen.shape-tall.layout-diagonal .flb-image { grid-column: span 7; }
.fl-flyer.kind-screen.shape-tall.layout-diagonal .flb-points,
.fl-flyer.kind-screen.shape-tall.layout-diagonal .flb-list { grid-column: span 5; }
.fl-flyer.kind-screen.shape-tall.layout-diagonal .flb-facts,
.fl-flyer.kind-screen.shape-tall.layout-diagonal .flb-offer { grid-column: span 6; }
.fl-flyer.kind-screen.shape-tall.layout-diagonal .flb-cta { grid-column: span 12; }
.fl-flyer.kind-screen.shape-tall.layout-layered .fl-inner.fl-blocks { gap: calc(var(--u) * .9); }
.fl-flyer.kind-screen.shape-tall.layout-poster .fl-inner.fl-blocks { gap: calc(var(--u) * .8); }
.fl-flyer.kind-screen.shape-tall.layout-poster .flb-facts,
.fl-flyer.kind-screen.shape-tall.layout-poster .flb-offer { padding: calc(var(--u) * .35) 0; }
.fl-flyer.kind-screen.shape-tall.layout-poster .fl-inner.fl-blocks .flb-cta { padding: calc(var(--u) * 1) calc(var(--u) * 2); }
.fl-flyer.kind-screen.shape-tall.layout-minimal .fl-inner.fl-blocks { gap: calc(var(--u) * .65); }
.fl-flyer.kind-screen.shape-tall.layout-minimal .fl-inner.fl-blocks .flb-image { height: calc(var(--u) * 13.5); }
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-hero { padding-top: calc(var(--u) * .8); }
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-points,
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-list,
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-facts { width: 100%; }
.fl-flyer.kind-screen.shape-tall.layout-minimal .flb-offer { width: 86%; }
.fl-flyer.kind-screen.shape-tall.layout-minimal .fl-inner.fl-blocks .flb-cta { padding: calc(var(--u) * .6) 0; }
.fl-flyer.shape-wide.layout-poster .fl-inner.fl-blocks { gap: calc(var(--u) * .6); }
.fl-flyer.shape-wide.layout-poster .flb-facts,
.fl-flyer.shape-wide.layout-poster .flb-offer { padding: calc(var(--u) * .35) 0; }
.fl-flyer.shape-wide.layout-minimal .fl-inner.fl-blocks { gap: calc(var(--u) * .7); }
.fl-flyer.shape-wide.layout-minimal .flb-hero { padding-top: calc(var(--u) * .6); }
.fl-flyer.shape-wide.layout-minimal .flb-offer { width: 88%; }
.fl-flyer.shape-wide.layout-minimal .flb-facts { padding: calc(var(--u) * .55) 0; }
.fl-flyer.shape-wide.layout-minimal .fl-inner.fl-blocks .flb-cta { padding: calc(var(--u) * .5) 0; }
`;
FLYER_CSS = FLYER_CSS + '\n' + BLOCK_LAYOUT_CSS;

/* ══ Small utilities ══ */
function el(id) { return document.getElementById(id); }
function qsa(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }
function esc(value) {
	return String(value === undefined || value === null ? '' : value)
		.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function escAttr(value) { return esc(value); }
function cleanText(value, maxLength) {
	var text = String(value === undefined || value === null ? '' : value)
		.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ')
		.replace(/\s+/g, ' ').trim();
	if (maxLength && text.length > maxLength) text = text.slice(0, maxLength).trim();
	return text;
}
function cleanMultilineText(value, maxLength) {
	var text = String(value === undefined || value === null ? '' : value)
		.replace(/\r\n?/g, '\n')
		.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ')
		.replace(/[ \t]+/g, ' ')
		.replace(/ *\n */g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
	if (maxLength && text.length > maxLength) text = text.slice(0, maxLength).trim();
	return text;
}
function truncate(text, maxLength) {
	var value = String(text === undefined || text === null ? '' : text);
	return value.length > maxLength ? value.slice(0, Math.max(0, maxLength - 1)) + '…' : value;
}
function nowIso() { return new Date().toISOString(); }
function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function readParamSafe(name, fallback) {
	try {
		var value = tool.param(name, fallback);
		return value === undefined || value === null ? fallback : value;
	} catch (e) { return fallback; }
}
function formatById(id) {
	var wanted = String(id || '');
	for (var i = 0; i < FORMATS.length; i++) if (FORMATS[i].id === wanted) return FORMATS[i];
	return FORMATS[1];
}
function templateById(id) {
	for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].id === id) return TEMPLATES[i];
	return TEMPLATES[0];
}
function paletteName(id) { return (PALETTES[id] && PALETTES[id].name) || 'Sunrise'; }
function pickEnum(value, allowed, fallback) {
	var wanted = String(value || '');
	for (var i = 0; i < allowed.length; i++) if (allowed[i] === wanted) return wanted;
	return fallback;
}
function pickOptionId(value, options, fallback) {
	var wanted = String(value || '');
	for (var i = 0; i < options.length; i++) if (options[i].id === wanted) return wanted;
	return fallback;
}
function shapeOfFormat(format) {
	var ratio = format.w / format.h;
	if (ratio <= 0.62) return 'ultra';
	if (ratio < 0.88) return 'tall';
	if (ratio <= 1.15) return 'square';
	return 'wide';
}
function slugify(text) {
	var value = String(text || '').toLowerCase();
	value = value.replace(/[\u0300-\u036f]/g, '');
	return value.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

/* ══ Colour helpers ══ */
function normalizeHex(value) {
	var raw = String(value || '').trim();
	if (!raw) return '';
	if (raw.charAt(0) !== '#') raw = '#' + raw;
	if (/^#[0-9a-fA-F]{3}$/.test(raw)) raw = '#' + raw.charAt(1) + raw.charAt(1) + raw.charAt(2) + raw.charAt(2) + raw.charAt(3) + raw.charAt(3);
	return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toUpperCase() : '';
}
function hexToRgb(hex) {
	var clean = normalizeHex(hex) || '#000000';
	return { r: parseInt(clean.slice(1, 3), 16), g: parseInt(clean.slice(3, 5), 16), b: parseInt(clean.slice(5, 7), 16) };
}
function rgbToHex(r, g, b) {
	function part(n) { var s = Math.max(0, Math.min(255, Math.round(n))).toString(16); return s.length < 2 ? '0' + s : s; }
	return ('#' + part(r) + part(g) + part(b)).toUpperCase();
}
function mixHex(fromHex, intoHex, amount) {
	var a = hexToRgb(fromHex), b = hexToRgb(intoHex);
	var t = Math.max(0, Math.min(1, amount));
	return rgbToHex(a.r * t + b.r * (1 - t), a.g * t + b.g * (1 - t), a.b * t + b.b * (1 - t));
}
function relativeLuminance(hex) {
	var rgb = hexToRgb(hex);
	var vals = [rgb.r, rgb.g, rgb.b].map(function (channel) {
		var c = channel / 255;
		return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2];
}
function contrastRatio(hexA, hexB) {
	var a = relativeLuminance(hexA), b = relativeLuminance(hexB);
	var lighter = Math.max(a, b), darker = Math.min(a, b);
	return (lighter + 0.05) / (darker + 0.05);
}
function contrastTextFor(hex) {
	var withWhite = contrastRatio(hex, '#FFFFFF');
	var withDark = contrastRatio(hex, '#0B0F14');
	return withWhite >= withDark ? '#FFFFFF' : '#0B0F14';
}

/* ══ URL + link helpers ══ */
function safeUrl(value) {
	var raw = String(value || '').trim();
	if (!raw) return '';
	if (/^www\./i.test(raw)) raw = 'https://' + raw;
	if (!/^https?:\/\//i.test(raw)) return '';
	if (/\s/.test(raw)) return '';
	try {
		var parsed = new URL(raw);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
		return parsed.href;
	} catch (e) { return ''; }
}
function safeImageUrl(value) {
	var raw = String(value || '').trim();
	if (!raw) return '';
	if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,]/i.test(raw)) return raw;
	return safeUrl(raw);
}
function shortUrl(url) {
	var value = String(url || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
	return value.length > 40 ? value.slice(0, 37) + '…' : value;
}
function isSafeHref(href) {
	var value = String(href || '').trim();
	if (/^https?:\/\//i.test(value)) return safeUrl(value) !== '';
	if (/^mailto:[^\s]+@[^\s]+$/i.test(value)) return true;
	if (/^tel:\+?[0-9]{6,}$/i.test(value)) return true;
	return false;
}
function linkifyText(rawText) {
	var text = String(rawText === undefined || rawText === null ? '' : rawText);
	var out = '';
	var pattern = /(https?:\/\/[^\s]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\+?\d[\d ().-]{5,}\d)/g;
	var lastIndex = 0, match;
	while ((match = pattern.exec(text)) !== null) {
		out += esc(text.slice(lastIndex, match.index));
		var token = match[0];
		var trimmed = token.replace(/[.,;:)\]]+$/, '');
		var trail = token.slice(trimmed.length);
		var href = '';
		if (/^https?:\/\//i.test(trimmed)) href = trimmed;
		else if (trimmed.indexOf('@') > -1 && trimmed.indexOf(' ') === -1) href = 'mailto:' + trimmed;
		else if (/^\+?\d/.test(trimmed)) {
			var digits = trimmed.replace(/[^\d+]/g, '');
			var digitCount = digits.replace(/\D/g, '').length;
			var looksLikeIsoDate = /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(trimmed);
			var looksLikeLocalPhone = /^\(?\d{2,4}\)?[-. ]\d{3}[-. ]\d{4}$/.test(trimmed) || /^\d{3}[-. ]\d{4}$/.test(trimmed);
			var looksLikePhone = !looksLikeIsoDate && (digitCount >= 10 || (digitCount >= 7 && looksLikeLocalPhone) || (digitCount >= 8 && /[+() ]/.test(trimmed)));
			if (looksLikePhone) href = 'tel:' + digits;
		}
		if (href && isSafeHref(href)) out += '<a href="' + escAttr(href) + '" target="_blank" rel="noopener">' + esc(trimmed) + '</a>';
		else out += esc(trimmed);
		out += esc(trail);
		lastIndex = match.index + token.length;
	}
	out += esc(text.slice(lastIndex));
	return out;
}
function highlightHeadlineHtml(headline, highlight) {
	var text = String(headline || '');
	var phrase = String(highlight || '');
	if (!phrase) return esc(text);
	var index = text.toLowerCase().indexOf(phrase.toLowerCase());
	if (index === -1) return esc(text);
	return esc(text.slice(0, index)) + '<span class="fl-hl">' + esc(text.slice(index, index + phrase.length)) + '</span>' + esc(text.slice(index + phrase.length));
}

/* ══ Flyer spec normalization ══ */
function normalizeSuggestions(raw) {
	var list = Array.isArray(raw) ? raw : (typeof raw === 'string' ? raw.split(/\n/) : []);
	var out = [];
	list.forEach(function (item) {
		var text = cleanText(item, 70).replace(/^\d+[.)]\s*/, '').replace(/^[-\u2022*]\s*/, '');
		if (!text) return;
		if (text.indexOf('?') > -1) return;
		out.push(text);
	});
	return out.slice(0, 4);
}
function normalizeHashtags(raw) {
	var list = Array.isArray(raw) ? raw : (typeof raw === 'string' ? raw.split(/[\s,]+/) : []);
	var seen = {};
	var out = [];
	list.forEach(function (item) {
		var tag = String(item || '').replace(/^#+/, '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 24);
		if (!tag) return;
		var key = tag.toLowerCase();
		if (seen[key]) return;
		seen[key] = true;
		out.push(tag);
	});
	return out.slice(0, 8);
}
/* ══ Free design (HTML/CSS) safety: sanitising, scoping and normalising ══ */
var FREE_HTML_TAGS = {
	DIV: 1, SECTION: 1, ARTICLE: 1, HEADER: 1, FOOTER: 1, MAIN: 1, ASIDE: 1,
	H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, P: 1, BR: 1, HR: 1, SPAN: 1,
	UL: 1, OL: 1, LI: 1, STRONG: 1, EM: 1, B: 1, I: 1, U: 1, S: 1, SMALL: 1, MARK: 1, SUP: 1, SUB: 1,
	BLOCKQUOTE: 1, FIGURE: 1, FIGCAPTION: 1, IMG: 1, A: 1,
	TABLE: 1, CAPTION: 1, THEAD: 1, TBODY: 1, TFOOT: 1, TR: 1, TD: 1, TH: 1,
	SVG: 1, G: 1, PATH: 1, CIRCLE: 1, ELLIPSE: 1, RECT: 1, LINE: 1, POLYLINE: 1, POLYGON: 1
};
var FREE_SVG_TAGS = { svg: 1, g: 1, path: 1, circle: 1, ellipse: 1, rect: 1, line: 1, polyline: 1, polygon: 1 };
var FREE_HTML_ATTRS = {
	'class': 1, style: 1, title: 1, alt: 1, width: 1, height: 1, colspan: 1, rowspan: 1,
	viewbox: 1, fill: 1, 'fill-opacity': 1, 'fill-rule': 1, stroke: 1, 'stroke-width': 1,
	'stroke-linecap': 1, 'stroke-linejoin': 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, 'stroke-opacity': 1,
	opacity: 1, transform: 1, d: 1, cx: 1, cy: 1, r: 1, rx: 1, ry: 1, x: 1, y: 1, x1: 1, y1: 1, x2: 1, y2: 1, points: 1, preserveaspectratio: 1
};
function sanitizeFreeCssDeclarations(declText) {
	var parts = String(declText || '').split(';');
	var out = [];
	parts.forEach(function (part) {
		var decl = String(part || '').replace(/[\u0000-\u001F]/g, ' ').replace(/[{}]/g, ' ').trim();
		if (!decl || decl.length > 600) return;
		var colon = decl.indexOf(':');
		if (colon < 1) return;
		var prop = decl.slice(0, colon).trim().toLowerCase();
		var val = decl.slice(colon + 1).trim();
		if (!/^-?[a-z][a-z0-9-]*$/.test(prop)) return;
		if (!val) return;
		if (/(url\s*\(|@import|expression\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|-moz-binding)/i.test(decl)) return;
		if (prop === 'position' && /fixed/i.test(val)) return;
		if (prop === 'content' && /[<>]/.test(val)) return;
		out.push(prop + ':' + val);
	});
	return out.join(';');
}
function sanitizeFreeCss(rawCss) {
	var css = String(rawCss === undefined || rawCss === null ? '' : rawCss).slice(0, 24000);
	css = css.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ').replace(/</g, ' ');
	var out = [];
	var i = 0, n = css.length;
	while (i < n) {
		while (i < n && /\s/.test(css.charAt(i))) i++;
		if (i >= n) break;
		if (css.charAt(i) === '}') { i++; continue; }
		if (css.charAt(i) === '@') {
			var depth = 0, sawBrace = false;
			while (i < n) {
				var atChar = css.charAt(i);
				if (atChar === '{') { depth++; sawBrace = true; i++; continue; }
				if (atChar === '}') { i++; depth--; if (sawBrace && depth <= 0) break; continue; }
				if (atChar === ';' && !sawBrace) { i++; break; }
				i++;
			}
			continue;
		}
		var selectorStart = i;
		while (i < n && css.charAt(i) !== '{' && css.charAt(i) !== '}') i++;
		if (i >= n) break;
		if (css.charAt(i) === '}') { i++; continue; }
		var selectorText = css.slice(selectorStart, i).replace(/[;{}]/g, ' ').trim();
		i++;
		var blockStart = i, blockDepth = 1;
		while (i < n && blockDepth > 0) {
			var blockChar = css.charAt(i);
			if (blockChar === '{') blockDepth++;
			else if (blockChar === '}') blockDepth--;
			i++;
		}
		if (blockDepth !== 0) break;
		var block = css.slice(blockStart, i - 1);
		if (!selectorText || selectorText.indexOf('@') > -1) continue;
		if (block.indexOf('{') > -1) continue;
		var cleanBlock = sanitizeFreeCssDeclarations(block);
		if (cleanBlock) out.push(selectorText + ' { ' + cleanBlock + '; }');
	}
	return out.join('\n');
}
function sanitizeFreeHref(value) {
	var raw = String(value || '').trim();
	if (!raw) return '';
	if (isSafeHref(raw)) return raw;
	return '';
}
function sanitizeFreeHtml(rawHtml) {
	var input = String(rawHtml === undefined || rawHtml === null ? '' : rawHtml).slice(0, 45000);
	if (!input.trim()) return '';
	if (typeof DOMParser === 'undefined' || typeof document === 'undefined') return '';
	var parsedDoc = null;
	try {
		parsedDoc = new DOMParser().parseFromString('<div id="fl-free-parse-root">' + input + '</div>', 'text/html');
	} catch (e) { return ''; }
	var sourceRoot = parsedDoc ? parsedDoc.getElementById('fl-free-parse-root') : null;
	if (!sourceRoot) return '';
	var outputRoot = document.createElement('div');
	var svgNamespace = 'http://www.w3.org/2000/svg';
	function cleanNode(node, parentOut) {
		if (node.nodeType === 3) {
			parentOut.appendChild(document.createTextNode(node.nodeValue || ''));
			return;
		}
		if (node.nodeType !== 1) return;
		var upperTag = node.tagName ? String(node.tagName).toUpperCase() : '';
		if (!FREE_HTML_TAGS[upperTag]) return;
		var lowerTag = String(node.tagName).toLowerCase();
		var element = FREE_SVG_TAGS[lowerTag] ? document.createElementNS(svgNamespace, lowerTag) : document.createElement(lowerTag);
		if (lowerTag === 'a') {
			var safeHref = sanitizeFreeHref(node.getAttribute('href'));
			if (safeHref) {
				element.setAttribute('href', safeHref);
				element.setAttribute('target', '_blank');
				element.setAttribute('rel', 'noopener');
			}
		}
		if (lowerTag === 'img') {
			var safeSrc = safeImageUrl(node.getAttribute('src') || '');
			if (!safeSrc) return;
			element.setAttribute('src', safeSrc);
		}
		var attributes = node.attributes || [];
		for (var i = 0; i < attributes.length; i++) {
			var attrName = String(attributes[i].name || '');
			var attrKey = attrName.toLowerCase();
			if (attrKey === 'href' || attrKey === 'src') continue;
			if (!FREE_HTML_ATTRS[attrKey]) continue;
			var attrValue = String(attributes[i].value || '');
			if (attrKey === 'class') {
				attrValue = attrValue.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 240);
				if (!attrValue) continue;
			} else if (attrKey === 'style') {
				attrValue = sanitizeFreeCssDeclarations(attrValue);
				if (!attrValue) continue;
			} else {
				if (attrValue.length > 500) attrValue = attrValue.slice(0, 500);
				if (/(javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|expression\s*\(|url\s*\()/i.test(attrValue)) continue;
			}
			element.setAttribute(attrName, attrValue);
		}
		if (lowerTag === 'img' || lowerTag === 'br' || lowerTag === 'hr') {
			parentOut.appendChild(element);
			return;
		}
		var childNodes = node.childNodes || [];
		for (var j = 0; j < childNodes.length; j++) cleanNode(childNodes[j], element);
		parentOut.appendChild(element);
	}
	var rootChildren = sourceRoot.childNodes || [];
	for (var k = 0; k < rootChildren.length; k++) cleanNode(rootChildren[k], outputRoot);
	return outputRoot.innerHTML || '';
}
function scopeSelectorList(selectorText) {
	var selectors = String(selectorText || '').split(',');
	var out = [];
	selectors.forEach(function (rawSelector) {
		var selector = String(rawSelector || '').trim().replace(/\s+/g, ' ');
		if (!selector) return;
		if (/^(html|body)(\b|$)/i.test(selector) || /^:root(\b|$)/i.test(selector)) return;
		if (selector.indexOf('.fl-free-root') === 0) out.push(selector);
		else out.push('.fl-free-root ' + selector);
	});
	return out.join(', ');
}
function scopeFreeCss(css) {
	var lines = String(css || '').split('\n');
	var out = [];
	lines.forEach(function (line) {
		var trimmed = String(line || '').trim();
		if (!trimmed) return;
		var brace = trimmed.indexOf('{');
		if (brace < 1) return;
		var selectorText = trimmed.slice(0, brace).trim();
		var body = trimmed.slice(brace + 1).replace(/\}\s*$/, '').trim();
		if (!body) return;
		var scopedSelector = scopeSelectorList(selectorText);
		if (!scopedSelector) return;
		out.push(scopedSelector + ' { ' + body + ' }');
	});
	return out.join('\n').slice(0, 40000);
}

/* ══ Rich JSON normalisers: design modifiers + blocks + free design ══ */
function normalizeDesign(raw) {
	var source = raw && typeof raw === 'object' ? raw : {};
	return {
		font: pickOptionId(source.font, DESIGN_FONTS, DESIGN_DEFAULT.font),
		bg: pickOptionId(source.bg, DESIGN_BGS, DESIGN_DEFAULT.bg),
		decor: pickOptionId(source.decor, DESIGN_DECORS, DESIGN_DEFAULT.decor),
		radius: pickEnum(source.radius, DESIGN_RADII, DESIGN_DEFAULT.radius),
		imageStyle: pickEnum(source.imageStyle, DESIGN_IMAGE_STYLES, DESIGN_DEFAULT.imageStyle)
	};
}
function designClassList(design) {
	var value = normalizeDesign(design);
	var classes = [];
	if (value.font !== 'auto') classes.push('font-' + value.font);
	if (value.bg !== 'plain') classes.push('bg-' + value.bg);
	if (value.decor !== 'orbs') classes.push('decor-' + value.decor);
	if (value.radius !== 'soft') classes.push('rad-' + value.radius);
	if (value.imageStyle !== 'rounded') classes.push('ds-img-' + value.imageStyle);
	return classes;
}
function normalizeBlockLabeledItems(raw, maxItems, labelLimit, valueLimit) {
	return (Array.isArray(raw) ? raw : []).map(function (item) {
		if (!item || typeof item !== 'object') return null;
		var label = cleanText(item.label, labelLimit);
		var value = cleanText(item.value, valueLimit);
		if (!value) return null;
		return { label: label || 'Info', value: value };
	}).filter(Boolean).slice(0, maxItems);
}
function normalizeBlock(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var type = String(raw.type || '').toLowerCase();
	if (type === 'hero') {
		var headline = cleanText(raw.headline, 90);
		if (!headline) return null;
		var highlight = cleanText(raw.highlight, 40);
		if (highlight && headline.toLowerCase().indexOf(highlight.toLowerCase()) === -1) highlight = '';
		return {
			type: 'hero', headline: headline, highlight: highlight,
			subheadline: cleanText(raw.subheadline, 140), kicker: cleanText(raw.kicker, 32), badge: cleanText(raw.badge, 24),
			style: pickEnum(raw.style, ['plain', 'band', 'boxed', 'underline', 'stack'], 'plain'),
			align: pickEnum(raw.align, ['left', 'center', 'right'], 'left')
		};
	}
	if (type === 'image') {
		var imageUrl = safeImageUrl(raw.url || '');
		if (!imageUrl) return null;
		return {
			type: 'image', url: imageUrl, alt: cleanText(raw.alt, 120), caption: cleanText(raw.caption, 120),
			style: pickEnum(raw.style, ['rounded', 'arch', 'circle', 'square', 'polaroid', 'bleed'], 'rounded'),
			size: pickEnum(raw.size, ['small', 'medium', 'large'], 'medium')
		};
	}
	if (type === 'points') {
		var pointItems = (Array.isArray(raw.items) ? raw.items : []).map(function (item) {
			if (item && typeof item === 'object') return cleanText(item.text || item.label || '', 80);
			return cleanText(item, 80);
		}).filter(Boolean).slice(0, 5);
		if (!pointItems.length) return null;
		return { type: 'points', items: pointItems, style: pickEnum(raw.style, ['bullets', 'checks', 'numbers', 'pills', 'cards', 'grid', 'two-col'], 'bullets') };
	}
	if (type === 'list') {
		var listItems = (Array.isArray(raw.items) ? raw.items : []).map(function (item) {
			if (typeof item === 'string') {
				var plainText = cleanText(item, 64);
				return plainText ? { text: plainText, note: '' } : null;
			}
			if (!item || typeof item !== 'object') return null;
			var listText = cleanText(item.text || item.label || '', 64);
			if (!listText) return null;
			return { text: listText, note: cleanText(item.note || item.detail || '', 90) };
		}).filter(Boolean).slice(0, 6);
		if (!listItems.length) return null;
		return { type: 'list', title: cleanText(raw.title, 40), items: listItems, style: pickEnum(raw.style, ['bullets', 'checks', 'numbers', 'two-col', 'cards'], 'checks') };
	}
	if (type === 'table') {
		var rawTableColumns = Array.isArray(raw.columns) ? raw.columns : (Array.isArray(raw.headers) ? raw.headers : []);
		var tableColumns = rawTableColumns.map(function (column) { return cleanText(column, 24); }).filter(Boolean).slice(0, 5);
		if (tableColumns.length < 2) return null;
		var tableRows = [];
		(Array.isArray(raw.rows) ? raw.rows : []).forEach(function (row) {
			if (tableRows.length >= 10) return;
			var rawCells = Array.isArray(row) ? row : (row && typeof row === 'object' && Array.isArray(row.cells) ? row.cells : null);
			if (!rawCells) return;
			var cleanCells = rawCells.slice(0, tableColumns.length).map(function (cell) { return cleanText(cell, 36); });
			while (cleanCells.length < tableColumns.length) cleanCells.push('');
			if (cleanCells.join('').trim()) tableRows.push(cleanCells);
		});
		if (!tableRows.length) return null;
		return { type: 'table', title: cleanText(raw.title, 40), columns: tableColumns, rows: tableRows, style: pickEnum(raw.style, ['striped', 'lined', 'boxed', 'cards'], 'striped') };
	}
	if (type === 'timetable') {
		var timetableColumns = (Array.isArray(raw.columns) ? raw.columns : []).map(function (column) { return cleanText(column, 20); }).filter(Boolean).slice(0, 5);
		if (timetableColumns.length < 2) return null;
		var timetableSlots = (Array.isArray(raw.slots) ? raw.slots : []).map(function (slot) {
			if (!slot || typeof slot !== 'object') return null;
			var slotTime = cleanText(slot.time, 14);
			var slotCells = (Array.isArray(slot.cells) ? slot.cells : []).slice(0, timetableColumns.length).map(function (cell) { return cleanText(cell, 30); });
			while (slotCells.length < timetableColumns.length) slotCells.push('');
			if (!slotTime && !slotCells.join('').trim()) return null;
			return { time: slotTime, cells: slotCells };
		}).filter(Boolean).slice(0, 8);
		if (!timetableSlots.length) return null;
		return { type: 'timetable', title: cleanText(raw.title, 40), cornerLabel: cleanText(raw.cornerLabel, 16), columns: timetableColumns, slots: timetableSlots, style: pickEnum(raw.style, ['grid', 'striped', 'cards'], 'grid') };
	}
	if (type === 'facts') {
		var factItems = normalizeBlockLabeledItems(raw.items, 4, 20, 60);
		if (!factItems.length) return null;
		return { type: 'facts', items: factItems, style: pickEnum(raw.style, ['rows', 'chips', 'grid', 'cells'], 'rows') };
	}
	if (type === 'offer') {
		var offerLabel = cleanText(raw.label, 24), offerValue = cleanText(raw.value, 26), offerNote = cleanText(raw.note, 60);
		if (!offerLabel && !offerValue) return null;
		return {
			type: 'offer', label: offerLabel, value: offerValue, note: offerNote,
			style: pickEnum(raw.style, ['plain', 'ribbon', 'ticket', 'stamp', 'banner', 'circle'], 'plain'),
			align: pickEnum(raw.align, ['left', 'center', 'right'], 'left')
		};
	}
	if (type === 'cta') {
		var ctaLabel = cleanText(raw.label, 34), ctaDetail = cleanText(raw.detail, 60), ctaUrl = safeUrl(raw.url || '');
		if (!ctaLabel && !ctaDetail) return null;
		return {
			type: 'cta', label: ctaLabel, detail: ctaDetail, url: ctaUrl,
			style: pickEnum(raw.style, ['bar', 'pill', 'outline', 'box', 'split'], 'bar'),
			align: pickEnum(raw.align, ['left', 'center', 'right'], 'left')
		};
	}
	if (type === 'contact') {
		var contactItems = normalizeBlockLabeledItems(raw.items, 4, 16, 60);
		if (!contactItems.length) return null;
		return { type: 'contact', items: contactItems, style: pickEnum(raw.style, ['inline', 'rows', 'pills', 'grid'], 'inline'), align: pickEnum(raw.align, ['left', 'center', 'right'], 'left') };
	}
	if (type === 'schedule') {
		var scheduleItems = (Array.isArray(raw.items) ? raw.items : []).map(function (item) {
			if (!item || typeof item !== 'object') return null;
			var label = cleanText(item.label, 60);
			if (!label) return null;
			return { time: cleanText(item.time, 14), label: label, note: cleanText(item.note, 80) };
		}).filter(Boolean).slice(0, 5);
		if (!scheduleItems.length) return null;
		return { type: 'schedule', title: cleanText(raw.title, 40), items: scheduleItems, style: pickEnum(raw.style, ['rows', 'timeline', 'cards'], 'rows') };
	}
	if (type === 'menu') {
		var menuItems = (Array.isArray(raw.items) ? raw.items : []).map(function (item) {
			if (!item || typeof item !== 'object') return null;
			var name = cleanText(item.name, 40);
			if (!name) return null;
			return { name: name, detail: cleanText(item.detail, 70), price: cleanText(item.price, 16) };
		}).filter(Boolean).slice(0, 6);
		if (!menuItems.length) return null;
		return { type: 'menu', title: cleanText(raw.title, 40), items: menuItems, style: pickEnum(raw.style, ['list', 'cards', 'two-col'], 'list') };
	}
	if (type === 'quote') {
		var quoteText = cleanText(raw.text, 180);
		if (!quoteText) return null;
		return { type: 'quote', text: quoteText, by: cleanText(raw.by, 60), style: pickEnum(raw.style, ['plain', 'bar', 'boxed'], 'bar') };
	}
	if (type === 'divider') {
		return { type: 'divider', style: pickEnum(raw.style, ['line', 'dots', 'thick', 'accent', 'space'], 'line') };
	}
	if (type === 'footer') {
		var footerText = cleanText(raw.text, 140);
		if (!footerText) return null;
		return { type: 'footer', text: footerText, style: pickEnum(raw.style, ['plain', 'band', 'line'], 'plain') };
	}
	return null;
}
function normalizeBlocks(raw) {
	if (!Array.isArray(raw)) return [];
	var out = [];
	for (var i = 0; i < raw.length && out.length < 10; i++) {
		var block = normalizeBlock(raw[i]);
		if (block) out.push(block);
	}
	return out;
}
function normalizeFreeDesign(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var rawHtml = typeof raw.freeHtml === 'string' ? raw.freeHtml : '';
	var rawCss = typeof raw.freeCss === 'string' ? raw.freeCss : '';
	if (raw.freeDesign && typeof raw.freeDesign === 'object') {
		if (!rawHtml && typeof raw.freeDesign.html === 'string') rawHtml = raw.freeDesign.html;
		if (!rawCss && typeof raw.freeDesign.css === 'string') rawCss = raw.freeDesign.css;
	}
	if (typeof rawHtml !== 'string' || !rawHtml.trim()) return null;
	var cleanHtml = sanitizeFreeHtml(rawHtml);
	if (!cleanHtml) return null;
	return { html: cleanHtml, css: sanitizeFreeCss(typeof rawCss === 'string' ? rawCss : '') };
}

/* ══ Selectable elements and bounded style overrides (structured + free) ══ */
function blockStyleOptionsForType(blockType) {
	return BLOCK_STYLE_OPTIONS[blockType] || [];
}
function blockStyleLabel(styleId) {
	return BLOCK_STYLE_LABELS[styleId] || cleanText(styleId, 30) || 'Default';
}
function blockTypeLabel(blockType) {
	return BLOCK_TYPE_LABELS[blockType] || cleanText(blockType, 30) || 'Block';
}
function legacyTargetExists(spec, targetId) {
	if (!spec) return false;
	if (targetId === 'legacy:headline') return !!spec.headline;
	if (targetId === 'legacy:subheadline') return !!spec.subheadline;
	if (targetId === 'legacy:kicker') return !!spec.kicker;
	if (targetId === 'legacy:badge') return !!spec.badge;
	if (targetId === 'legacy:image') return !!(spec.image && spec.image.url);
	if (targetId === 'legacy:points') return !!(spec.points && spec.points.length);
	if (targetId === 'legacy:facts') return !!(spec.facts && spec.facts.length);
	if (targetId === 'legacy:offer') return !!(spec.offer && (spec.offer.value || spec.offer.label));
	if (targetId === 'legacy:cta') return !!(spec.cta && (spec.cta.label || spec.cta.detail));
	if (targetId === 'legacy:links') return !!(spec.links && spec.links.length);
	if (targetId === 'legacy:contact') return !!(spec.contact && spec.contact.length);
	if (targetId === 'legacy:footer') return !!spec.footer;
	return false;
}
function selectableTargetsForSpec(spec) {
	var targets = [];
	if (!spec || (spec.freeDesign && spec.freeDesign.html)) return targets;
	if (Array.isArray(spec.blocks) && spec.blocks.length) {
		var occurrences = {};
		spec.blocks.forEach(function (block, blockIndex) {
			if (!block || !BLOCK_TYPE_LABELS[block.type]) return;
			var occurrence = occurrences[block.type] || 0;
			occurrences[block.type] = occurrence + 1;
			targets.push({
				id: 'block:' + block.type + ':' + occurrence,
				kind: 'block',
				type: block.type,
				block: block,
				blockIndex: blockIndex,
				occurrence: occurrence,
				styleType: block.type,
				label: 'Block ' + (blockIndex + 1) + ' · ' + blockTypeLabel(block.type)
			});
		});
		return targets;
	}
	Object.keys(LEGACY_TARGETS).forEach(function (targetId) {
		if (!legacyTargetExists(spec, targetId)) return;
		var definition = LEGACY_TARGETS[targetId];
		targets.push({ id: targetId, kind: 'legacy', label: definition.label, styleType: definition.styleType });
	});
	return targets;
}
function targetInfoById(spec, targetId) {
	var targets = selectableTargetsForSpec(spec);
	for (var i = 0; i < targets.length; i++) if (targets[i].id === targetId) return targets[i];
	return null;
}
function normalizeOverrideTextColor(raw) {
	var value = String(raw === undefined || raw === null ? '' : raw).trim();
	if (!value || value === 'auto') return '';
	if (value === 'ink' || value === 'muted' || value === 'accent') return value;
	return normalizeHex(value);
}
function normalizeElementOverride(targetInfo, raw) {
	if (!targetInfo || !raw || typeof raw !== 'object') return null;
	var out = {};
	if (targetInfo.kind === 'block') {
		var styleId = String(raw.blockStyle || '').trim();
		if (styleId && blockStyleOptionsForType(targetInfo.type).indexOf(styleId) > -1) out.blockStyle = styleId;
	}
	var align = String(raw.align || '').trim();
	if (align === 'left' || align === 'center' || align === 'right') out.align = align;
	var textColor = normalizeOverrideTextColor(raw.textColor);
	if (textColor) out.textColor = textColor;
	var sizeStep = String(raw.sizeStep || '').trim();
	if (sizeStep === 'small' || sizeStep === 'large') out.sizeStep = sizeStep;
	return Object.keys(out).length ? out : null;
}
function normalizeOverrides(raw, spec) {
	if (!raw || typeof raw !== 'object' || (spec && spec.freeDesign && spec.freeDesign.html)) return {};
	var targetsById = {};
	selectableTargetsForSpec(spec).forEach(function (target) { targetsById[target.id] = target; });
	var out = {};
	Object.keys(raw).forEach(function (targetId) {
		var target = targetsById[targetId];
		if (!target) return;
		var clean = normalizeElementOverride(target, raw[targetId]);
		if (clean) out[targetId] = clean;
	});
	return out;
}
function mergeOverridesForSpec(previousOverrides, incomingOverrides, spec) {
	var merged = {};
	var previous = normalizeOverrides(previousOverrides, spec);
	var incoming = normalizeOverrides(incomingOverrides, spec);
	Object.keys(previous).forEach(function (targetId) { merged[targetId] = Object.assign({}, previous[targetId]); });
	Object.keys(incoming).forEach(function (targetId) {
		merged[targetId] = Object.assign({}, merged[targetId] || {}, incoming[targetId]);
	});
	return normalizeOverrides(merged, spec);
}
function applySpecOverrides(spec, overrides) {
	if (!spec) return;
	if (overrides && Object.keys(overrides).length) spec.overrides = overrides;
	else delete spec.overrides;
}
function normalizeFlyerLogo(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var key = cleanText(raw.key || raw.assetKey || '', 40);
	var url = safeImageUrl(raw.url || '');
	if (!url && key) url = companyLogoUrlByKey(key);
	if (!url) return null;
	var logo = {
		url: url,
		alt: cleanText(raw.alt, 100) || (_companyProfile && _companyProfile.name ? _companyProfile.name + ' logo' : 'Company logo'),
		placement: pickEnum(String(raw.placement || '').toLowerCase(), ['auto', 'header', 'footer'], 'auto'),
		size: pickEnum(String(raw.size || '').toLowerCase(), ['small', 'medium', 'large'], 'small'),
		align: pickEnum(String(raw.align || '').toLowerCase(), ['left', 'center', 'right'], 'left')
	};
	if (logo.placement === 'auto') logo.placement = 'header';
	if (key) logo.key = key;
	return logo;
}

function normalizeFlyerSpec(raw, formatId) {
	if (!raw || typeof raw !== 'object') return null;
	var headline = cleanText(raw.headline, 90);
	if (!headline) return null;
	var spec = {};
	spec.headline = headline;
	spec.template = TEMPLATE_IDS.indexOf(String(raw.template || '')) > -1 ? String(raw.template) : 'bold';
	spec.palette = PALETTE_IDS.indexOf(String(raw.palette || '')) > -1 ? String(raw.palette) : 'sunrise';
	spec.accent = normalizeHex(raw.accent || '');
	spec.kicker = cleanText(raw.kicker, 32);
	spec.badge = cleanText(raw.badge, 24);
	spec.subheadline = cleanText(raw.subheadline, 140);
	spec.highlight = cleanText(raw.highlight, 40);
	if (spec.highlight && headline.toLowerCase().indexOf(spec.highlight.toLowerCase()) === -1) spec.highlight = '';
	spec.points = (Array.isArray(raw.points) ? raw.points : [])
		.map(function (point) { return cleanText(point, 80); })
		.filter(Boolean).slice(0, 4);
	spec.facts = (Array.isArray(raw.facts) ? raw.facts : []).map(function (fact) {
		if (!fact || typeof fact !== 'object') return null;
		var label = cleanText(fact.label, 20);
		var value = cleanText(fact.value, 60);
		if (!value) return null;
		return { label: label || 'Info', value: value };
	}).filter(Boolean).slice(0, 4);
	if (raw.offer && typeof raw.offer === 'object') {
		var offer = { label: cleanText(raw.offer.label, 24), value: cleanText(raw.offer.value, 26), note: cleanText(raw.offer.note, 60) };
		if (offer.value || offer.label) spec.offer = offer;
	}
	if (raw.cta && typeof raw.cta === 'object') {
		var cta = { label: cleanText(raw.cta.label, 34), detail: cleanText(raw.cta.detail, 60), url: safeUrl(raw.cta.url || '') };
		if (cta.label || cta.detail) spec.cta = cta;
	}
	spec.links = (Array.isArray(raw.links) ? raw.links : []).map(function (link) {
		if (!link || typeof link !== 'object') return null;
		var label = cleanText(link.label, 28);
		var url = safeUrl(link.url || '');
		if (!label || !url) return null;
		return { label: label, url: url };
	}).filter(Boolean).slice(0, 2);
	spec.contact = (Array.isArray(raw.contact) ? raw.contact : []).map(function (row) {
		if (!row || typeof row !== 'object') return null;
		var label = cleanText(row.label, 16);
		var value = cleanText(row.value, 60);
		if (!value) return null;
		return { label: label || 'Contact', value: value };
	}).filter(Boolean).slice(0, 3);
	if (raw.image && typeof raw.image === 'object') {
		var imageUrl = safeImageUrl(raw.image.url || '');
		if (imageUrl) {
			spec.image = { url: imageUrl, alt: cleanText(raw.image.alt, 120) || headline };
			var imageCredit = cleanText(raw.image.credit, 180);
			if (imageCredit) spec.image.credit = imageCredit;
			var imageCreditUrl = safeUrl(raw.image.creditUrl || raw.image.sourceUrl || '');
			if (imageCreditUrl) spec.image.creditUrl = imageCreditUrl;
			var imageLicense = cleanText(raw.image.license, 120);
			if (imageLicense) spec.image.license = imageLicense;
			if (raw.image.creditRequired === false) spec.image.creditRequired = false;
			else if (raw.image.creditRequired === true) spec.image.creditRequired = true;
			else if (imageCredit || imageLicense) spec.image.creditRequired = imageCreditIsRequired({ credit: imageCredit, license: imageLicense });
		}
	}
	spec.footer = cleanText(raw.footer, 140);
	spec.caption = cleanMultilineText(raw.caption, 600);
	spec.hashtags = normalizeHashtags(raw.hashtags);
	spec.summary = cleanText(raw.summary, 240);
	spec.suggestions = normalizeSuggestions(raw.suggestions);
	spec.design = normalizeDesign(raw.design);
	spec.blocks = normalizeBlocks(raw.blocks);
	spec.layout = spec.blocks.length ? pickEnum(String(raw.layout || '').toLowerCase(), BLOCK_LAYOUT_IDS, 'auto') : 'auto';
	var freeDesign = normalizeFreeDesign(raw);
	if (freeDesign) spec.freeDesign = freeDesign;
	var normalizedLogo = normalizeFlyerLogo(raw.logo);
	if (normalizedLogo) spec.logo = normalizedLogo;
	var normalizedOverrides = normalizeOverrides(raw.overrides, spec);
	if (Object.keys(normalizedOverrides).length) spec.overrides = normalizedOverrides;
	return spec;
}
function effectivePalette(spec) {
	var base = (spec && PALETTES[spec.palette]) || PALETTES.sunrise;
	var result = {
		bg: base.bg, ink: base.ink, muted: base.muted, accent: base.accent, onAccent: base.onAccent,
		accent2: base.accent2, onAccent2: base.onAccent2, panel: base.panel, soft: base.soft, line: base.line, deep: base.deep
	};
	if (spec && spec.accent) {
		result.accent = spec.accent;
		result.onAccent = contrastTextFor(spec.accent);
		result.soft = mixHex(spec.accent, base.bg, 0.14);
	}
	return result;
}
function blockWordParts(block) {
	var parts = [];
	if (!block) return parts;
	['title', 'headline', 'subheadline', 'kicker', 'badge', 'label', 'value', 'note', 'detail', 'text', 'by', 'cornerLabel', 'caption', 'alt'].forEach(function (key) {
		if (typeof block[key] === 'string' && block[key]) parts.push(block[key]);
	});
	if (Array.isArray(block.items)) {
		block.items.forEach(function (item) {
			if (typeof item === 'string') { parts.push(item); return; }
			if (!item || typeof item !== 'object') return;
			['text', 'label', 'value', 'note', 'detail', 'time', 'name', 'price'].forEach(function (key) { if (item[key]) parts.push(item[key]); });
		});
	}
	if (Array.isArray(block.columns)) block.columns.forEach(function (column) { if (column) parts.push(column); });
	if (Array.isArray(block.rows)) block.rows.forEach(function (row) { (row || []).forEach(function (cell) { if (cell) parts.push(cell); }); });
	if (Array.isArray(block.slots)) block.slots.forEach(function (slot) { if (!slot) return; if (slot.time) parts.push(slot.time); (slot.cells || []).forEach(function (cell) { if (cell) parts.push(cell); }); });
	return parts;
}
function displayWordCount(spec) {
	if (!spec) return 0;
	var parts = [];
	if (spec.blocks && spec.blocks.length && !(spec.freeDesign && spec.freeDesign.html)) {
		spec.blocks.forEach(function (block) { parts = parts.concat(blockWordParts(block)); });
	} else {
		parts = [spec.kicker, spec.badge, spec.headline, spec.subheadline];
		(spec.points || []).forEach(function (point) { parts.push(point); });
		(spec.facts || []).forEach(function (fact) { parts.push(fact.label); parts.push(fact.value); });
		if (spec.offer) { parts.push(spec.offer.label); parts.push(spec.offer.value); parts.push(spec.offer.note); }
		if (spec.cta) { parts.push(spec.cta.label); parts.push(spec.cta.detail); }
		(spec.links || []).forEach(function (link) { parts.push(link.label); });
		(spec.contact || []).forEach(function (row) { parts.push(row.label); parts.push(row.value); });
		parts.push(spec.footer);
	}
	var text = parts.filter(Boolean).join(' ');
	var words = text.split(/\s+/).filter(function (word) { return /[A-Za-z0-9\u00C0-\u024F]/.test(word); });
	return words.length;
}
function specHasLinkOrContact(spec) {
	if (!spec) return false;
	if (spec.cta && spec.cta.url) return true;
	if (spec.links && spec.links.length) return true;
	if (spec.contact && spec.contact.length) return true;
	if (Array.isArray(spec.blocks)) {
		for (var i = 0; i < spec.blocks.length; i++) {
			var block = spec.blocks[i];
			if (!block) continue;
			if (block.type === 'cta' && block.url) return true;
			if (block.type === 'contact' && block.items && block.items.length) return true;
		}
	}
	return false;
}

/* ══ Persisted model ══ */
function defaultFormatId() {
	var wanted = String(readParamSafe('defaultFormat', '') || '');
	for (var i = 0; i < FORMATS.length; i++) if (FORMATS[i].id === wanted) return wanted;
	return 'whatsapp-status';
}
function defaultDB() {
	return {
		version: DB_VERSION,
		format: defaultFormatId(),
		designMode: 'json',
		flyerFormat: '',
		flyer: null,
		styleChoice: '',
		paletteChoice: '',
		history: [],
		savedVersions: [],
		alternatives: [],
		activeAlternativeId: '',
		localMemory: defaultSharedMemory(),
		savedImages: [],
		activeSessionId: '',
		chatCache: { sessionId: '', messages: [] },
		referenceTemplate: null,
		_instanceId: '',
		_parentRecordId: ''
	};
}
function normalizeChatCache(raw, fallbackSessionId) {
	var cache = { sessionId: fallbackSessionId || '', messages: [] };
	if (!raw || typeof raw !== 'object') return cache;
	if (raw.sessionId) cache.sessionId = String(raw.sessionId);
	if (Array.isArray(raw.messages)) {
		cache.messages = raw.messages.filter(function (message) {
			return message && typeof message === 'object' && (message.role === 'user' || message.role === 'ai') && typeof message.text === 'string';
		}).slice(-20).map(function (message) {
			var copy = { role: message.role, text: truncate(message.text, 2000), time: message.time || nowIso(), userId: message.userId || '', userName: message.userName || '' };
			if (message.kind) copy.kind = message.kind;
			if (Array.isArray(message.suggestions)) copy.suggestions = normalizeSuggestions(message.suggestions);
			if (message.meta) copy.meta = message.meta;
			if (message.isError) copy.isError = true;
			return copy;
		});
	}
	return cache;
}
function normalizeDB(val) {
	var base = defaultDB();
	if (!val || typeof val !== 'object') return base;
	var wantedFormat = String(val.format || '');
	if (FORMATS.some(function (f) { return f.id === wantedFormat; })) base.format = wantedFormat;
	base.designMode = String(val.designMode || '') === 'free' ? 'free' : 'json';
	base.styleChoice = TEMPLATE_IDS.indexOf(String(val.styleChoice || '')) > -1 ? String(val.styleChoice) : '';
	base.paletteChoice = PALETTE_IDS.indexOf(String(val.paletteChoice || '')) > -1 ? String(val.paletteChoice) : '';
	if (val.flyer && typeof val.flyer === 'object') {
		base.flyer = normalizeFlyerSpec(val.flyer, base.format);
	}
	if (base.flyer) {
		var wantedFlyerFormat = String(val.flyerFormat || '');
		base.flyerFormat = FORMATS.some(function (f) { return f.id === wantedFlyerFormat; }) ? wantedFlyerFormat : base.format;
	}
	if (Array.isArray(val.history)) {
		base.history = val.history.map(function (entry) {
			if (!entry || typeof entry !== 'object') return null;
			var entryFormat = FORMATS.some(function (f) { return f.id === entry.format; }) ? String(entry.format) : base.format;
			var flyer = normalizeFlyerSpec(entry.flyer, entryFormat);
			if (!flyer) return null;
			return {
				id: String(entry.id || uid('hist')),
				at: String(entry.at || nowIso()),
				label: cleanText(entry.label, 80) || flyer.headline,
				format: entryFormat,
				flyer: flyer
			};
		}).filter(Boolean).slice(0, HISTORY_MAX);
	}
	base.savedVersions = normalizeSavedVersions(val.savedVersions, base.format);
	base.alternatives = normalizeAlternatives(val.alternatives, base.format);
	base.activeAlternativeId = String(val.activeAlternativeId || '');
	if (!base.alternatives.some(function (item) { return item.id === base.activeAlternativeId; })) base.activeAlternativeId = '';
	base.localMemory = normalizeSharedMemory(val.localMemory);
	base.activeSessionId = String(val.activeSessionId || '');
	base.chatCache = normalizeChatCache(val.chatCache, base.activeSessionId);
	base.savedImages = normalizeSavedImages(val.savedImages);
	base.referenceTemplate = normalizeReferenceTemplate(val.referenceTemplate);
	base._instanceId = String(val._instanceId || '');
	base._parentRecordId = String(val._parentRecordId || '');
	return base;
}

/* ══ Shared scope workspace (CMS-managed memory + photo library) ══
   The CMS shares data between objects in the same folder or application.
   The html-tool SDK exposes the generic CMS scope API:

     tool.requestSharedData('get' | 'update', {
       scope: 'folder' | 'application',
       namespace: 'ai-flyer-builder',
       baseVersion: <version from the last get/update>,
       data: { schema: 1, memory: {...}, media: [...] }
     }, function (err, result) { ... });

   The CMS resolves the current object's folder/application, enforces access,
   stores the shared document and manages its version. No helper object types
   are created and no allowedObjectTypes entries are needed for sharing.
   Image files still live in CMS storage (requestUpload / requestUploadBinary);
   the shared document stores only their metadata.
   Without the CMS API, or when shareScope is none, memory and photos stay in
   this record only (DB.localMemory + DB.savedImages). */
var SHARED_SCOPE_NAMESPACE = 'ai-flyer-builder';
var SHARED_SCOPE_SCHEMA = 1;
var SHARED_SCOPE_MAX_BYTES = 450000;
var SHARED_MEDIA_LIST_MAX = 24;

function shareScopeParam() {
	var raw = String(readParamSafe('shareScope', 'folder') || '').trim().toLowerCase();
	if (raw === 'none' || raw === 'off' || raw === 'local') return '';
	if (raw === 'application' || raw === 'app') return 'application';
	return 'folder';
}
function shareScopeRequested() { return shareScopeParam() !== ''; }
function scopeSharingApiAvailable() {
	try { return typeof tool.requestSharedData === 'function'; } catch (e) { return false; }
}
function sharedScopeActive() { return shareScopeRequested() && scopeSharingApiAvailable(); }
function sharedScopeUnavailable() { return shareScopeRequested() && !scopeSharingApiAvailable(); }
function sharedScopeErrorText(error) {
	var code = String(error && error.message ? error.message : (error || ''));
	var lower = code.toLowerCase();
	if (/not_available|not configured|not supported/.test(lower)) return 'The CMS shared-data API is not available on this field.';
	if (/not_in_scope|outside.*(folder|application)/.test(lower)) return 'This object is not inside a CMS folder or application, so shared data cannot be resolved.';
	if (/forbidden|permission|denied|unauthor/.test(lower)) return 'You do not have permission to change this shared scope data.';
	if (/conflict|modified elsewhere|version/.test(lower)) return 'Another object updated the shared data at the same time. Try again.';
	if (/too_large|size|limit/.test(lower)) return 'The shared data is larger than the CMS allows.';
	return code || 'Shared data request failed.';
}
function cloneSharedValue(value) {
	if (value === undefined) return undefined;
	try { return JSON.parse(JSON.stringify(value)); } catch (e) { return value; }
}
function usableImageUrl(value) {
	var raw = String(value === undefined || value === null ? '' : value).trim();
	if (!raw || raw.length > 2200) return '';
	if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,]/i.test(raw)) return raw;
	if (/^mock:\/\//i.test(raw)) return raw;
	return safeUrl(raw);
}
function recordObjectId(object) {
	return String((object && (object.id || object._id || object.objectId)) || '');
}
function currentUserSnapshot() {
	var user = _user || getUserSafe() || {};
	return { userId: String(user.id || 'anon'), userName: String(user.name || 'User') };
}

/* ── Shared memory model ── */
function defaultSharedMemory() {
	return {
		subject: '',
		summary: '',
		facts: [],
		houseStyle: { template: '', palette: '', accent: '' },
		flyers: [],
		updatedAt: '',
		updatedBy: { userId: '', userName: '' }
	};
}
function normalizeSharedFact(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var label = cleanText(raw.label, 24);
	var value = cleanText(raw.value, 120);
	if (!label || !value) return null;
	return { label: label, value: value };
}
function normalizeSharedFacts(raw) {
	var out = [];
	var seenLabels = {};
	(Array.isArray(raw) ? raw : []).forEach(function (item) {
		var fact = normalizeSharedFact(item);
		if (!fact) return;
		var key = fact.label.toLowerCase();
		if (seenLabels[key]) return;
		seenLabels[key] = true;
		out.push(fact);
	});
	return out.slice(0, 12);
}
function normalizeHouseStyle(raw) {
	var style = { template: '', palette: '', accent: '' };
	if (!raw || typeof raw !== 'object') return style;
	var template = String(raw.template || '');
	if (TEMPLATE_IDS.indexOf(template) > -1) style.template = template;
	var palette = String(raw.palette || '');
	if (PALETTE_IDS.indexOf(palette) > -1) style.palette = palette;
	style.accent = normalizeHex(raw.accent || '');
	return style;
}
function normalizeFlyerSummary(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var headline = cleanText(raw.headline, 90);
	if (!headline) return null;
	var formatId = String(raw.format || '');
	if (!FORMATS.some(function (format) { return format.id === formatId; })) formatId = '';
	var template = String(raw.template || '');
	if (TEMPLATE_IDS.indexOf(template) === -1) template = '';
	var palette = String(raw.palette || '');
	if (PALETTE_IDS.indexOf(palette) === -1) palette = '';
	var font = pickOptionId(raw.font, DESIGN_FONTS, '');
	if (font === 'auto') font = '';
	var bg = pickOptionId(raw.bg, DESIGN_BGS, '');
	if (bg === 'plain') bg = '';
	var layout = String(raw.layout || '');
	if (BLOCK_LAYOUT_IDS.indexOf(layout) === -1) layout = 'auto';
	return {
		headline: headline,
		format: formatId,
		template: template,
		palette: palette,
		accent: normalizeHex(raw.accent || ''),
		font: font,
		bg: bg,
		blocks: cleanText(raw.blocks, 120),
		layout: layout,
		freeDesign: raw.freeDesign === true,
		at: cleanText(raw.at, 40),
		source: cleanText(raw.source, 80)
	};
}
function normalizeSharedMemory(raw) {
	var memory = defaultSharedMemory();
	if (!raw || typeof raw !== 'object') return memory;
	memory.subject = cleanText(raw.subject, 120);
	memory.summary = cleanText(raw.summary, 1200);
	memory.facts = normalizeSharedFacts(raw.facts);
	memory.houseStyle = normalizeHouseStyle(raw.houseStyle);
	memory.flyers = (Array.isArray(raw.flyers) ? raw.flyers : []).map(normalizeFlyerSummary).filter(Boolean).slice(0, FOLDER_FLYER_SUMMARY_MAX);
	memory.updatedAt = cleanText(raw.updatedAt, 40);
	if (raw.updatedBy && typeof raw.updatedBy === 'object') {
		memory.updatedBy = { userId: cleanText(raw.updatedBy.userId, 80), userName: cleanText(raw.updatedBy.userName, 80) };
	}
	return memory;
}
function normalizeRememberedSharedInfo(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var facts = [];
	var seenLabels = {};
	(Array.isArray(raw.facts) ? raw.facts : []).forEach(function (item) {
		var fact = normalizeSharedFact(item);
		if (!fact) return;
		var key = fact.label.toLowerCase();
		if (seenLabels[key]) return;
		seenLabels[key] = true;
		facts.push(fact);
	});
	var note = cleanText(raw.note, 300);
	if (!facts.length && !note) return null;
	return { facts: facts.slice(0, 6), note: note };
}
function flyerSummaryFromSpec(spec, formatId, meta) {
	if (!spec || typeof spec !== 'object') return null;
	var design = normalizeDesign(spec.design);
	var blockTypes = (spec.blocks || []).map(function (block) { return block.type; }).join(',');
	return normalizeFlyerSummary({
		headline: spec.headline,
		template: spec.template,
		palette: spec.palette,
		accent: spec.accent || '',
		font: design.font,
		bg: design.bg,
		blocks: blockTypes,
		layout: spec.layout || 'auto',
		freeDesign: !!(spec.freeDesign && spec.freeDesign.html),
		format: formatId || '',
		at: (meta && meta.at) || '',
		source: (meta && meta.source) || ''
	});
}
function flyerSummaryKey(summary) {
	if (!summary) return '';
	return [String(summary.headline || '').toLowerCase(), summary.template || '', summary.palette || '', summary.accent || '', summary.format || '', summary.font || '', summary.bg || '', summary.blocks || '', summary.layout || '', summary.freeDesign ? 'free' : ''].join('|');
}
function normalizeSavedImages(raw) {
	var out = [];
	var seenUrls = {};
	(Array.isArray(raw) ? raw : []).forEach(function (item) {
		if (!item || typeof item !== 'object') return;
		var url = usableImageUrl(item.url);
		if (!url || seenUrls[url]) return;
		seenUrls[url] = true;
		out.push({
			id: cleanText(item.id, 60) || ('img_' + (out.length + 1)),
			url: url,
			name: cleanText(item.name, 120) || 'Photo',
			size: Number(item.size) || 0,
			type: cleanText(item.type, 60),
			at: cleanText(item.at, 40),
			credit: cleanText(item.credit, 180),
			creditUrl: safeUrl(item.creditUrl || item.sourceUrl || ''),
			license: cleanText(item.license, 60),
			creditRequired: item.creditRequired === false ? false : (item.creditRequired === true ? true : (cleanText(item.credit, 180) ? imageCreditIsRequired(item) : false)),
			sourceUrl: safeUrl(item.sourceUrl || ''),
			source: cleanText(item.source, 60)
		});
	});
	return out.slice(0, SHARED_MEDIA_LIST_MAX);
}

/* ── Shared media model (metadata only; files live in CMS storage) ── */
function normalizeSharedMediaEntry(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var url = usableImageUrl(raw.url);
	if (!url) return null;
	var credit = cleanText(raw.credit, 180);
	var license = cleanText(raw.license, 60);
	var creditRequired = raw.creditRequired === false ? false : (raw.creditRequired === true ? true : (credit ? imageCreditIsRequired({ credit: credit, license: license }) : false));
	return {
		id: cleanText(raw.id, 60) || uid('media'),
		url: url,
		name: cleanText(raw.name || raw.fileName, 120) || 'Photo',
		size: Number(raw.size) || 0,
		type: cleanText(raw.type || raw.contentType, 60),
		alt: cleanText(raw.alt, 120),
		at: cleanText(raw.at || raw.uploadedAt, 40),
		by: cleanText(raw.by, 80) || cleanText((raw.uploadedBy && raw.uploadedBy.userName) || '', 80),
		credit: credit,
		creditUrl: safeUrl(raw.creditUrl || raw.sourceUrl || ''),
		license: license,
		creditRequired: creditRequired,
		sourceUrl: safeUrl(raw.sourceUrl || ''),
		source: cleanText(raw.source, 60)
	};
}
function normalizeSharedMedia(raw) {
	var out = [];
	var seenUrls = {};
	(Array.isArray(raw) ? raw : []).forEach(function (item) {
		var entry = normalizeSharedMediaEntry(item);
		if (!entry || seenUrls[entry.url]) return;
		seenUrls[entry.url] = true;
		out.push(entry);
	});
	return out.slice(0, SHARED_MEDIA_LIST_MAX);
}
function normalizeSharedScopeData(raw) {
	var value = raw;
	if (typeof value === 'string') {
		try { value = JSON.parse(value); } catch (e) { value = null; }
	}
	if (!value || typeof value !== 'object') value = {};
	return {
		schema: SHARED_SCOPE_SCHEMA,
		memory: normalizeSharedMemory(value.memory),
		media: normalizeSharedMedia(value.media || value.images)
	};
}

/* ── Shared scope API calls ── */
function requestSharedScope(action, params, callback) {
	if (!scopeSharingApiAvailable()) { callback('not_available', null); return; }
	try {
		tool.requestSharedData(action, params, function (err, result) {
			if (err) {
				callback(String(err && err.message ? err.message : err), result || null);
				return;
			}
			callback(null, result || {});
		});
	} catch (e) {
		callback((e && e.message) ? e.message : 'shared_data_failed', null);
	}
}
function parseSharedScopeResult(result) {
	var resultObject = result && typeof result === 'object' ? result : {};
	var hasData = Object.prototype.hasOwnProperty.call(resultObject, 'data');
	var rawData = hasData ? resultObject.data : null;
	return {
		hasData: hasData,
		data: normalizeSharedScopeData(hasData ? rawData : null),
		version: resultObject.version !== undefined ? resultObject.version : resultObject._version,
		updatedAt: resultObject.updatedAt || '',
		updatedBy: resultObject.updatedBy || null
	};
}
function getSharedScopeDocument(callback) {
	if (!sharedScopeActive()) { callback('not_available', null); return; }
	requestSharedScope('get', { scope: shareScopeParam(), namespace: SHARED_SCOPE_NAMESPACE }, function (err, result) {
		if (err) { callback(err, null); return; }
		var parsed = parseSharedScopeResult(result);
		callback(null, { data: parsed.data, version: parsed.version, updatedAt: parsed.updatedAt, updatedBy: parsed.updatedBy });
	});
}
function processSharedScopeQueue() {
	if (_sharedScope.saving) return;
	var job = _sharedScope.queue.shift();
	if (!job) return;
	_sharedScope.saving = true;
	var scopeName = job.scope;
	var attempts = 0;
	function finish(err, result) {
		try {
			job.callback(err || null, result || null);
		} finally {
			_sharedScope.saving = false;
			if (_sharedScope.queue.length) processSharedScopeQueue();
		}
	}
	function attemptUpdate() {
		attempts += 1;
		getSharedScopeDocument(function (getErr, doc) {
			if (getErr) { finish(getErr, null); return; }
			var nextData;
			try {
				nextData = normalizeSharedScopeData(job.mutator(normalizeSharedScopeData(doc.data)));
			} catch (e) {
				finish((e && e.message) ? e.message : 'shared_update_failed', null);
				return;
			}
			var serialized = '';
			try { serialized = JSON.stringify(nextData); } catch (e) { finish('shared_data_invalid', null); return; }
			if (serialized.length > SHARED_SCOPE_MAX_BYTES) { finish('too_large', null); return; }
			var updateParams = { scope: scopeName, namespace: SHARED_SCOPE_NAMESPACE, data: nextData };
			if (doc.version !== undefined) updateParams.baseVersion = doc.version;
			requestSharedScope('update', updateParams, function (updateErr, updateResult) {
				if (updateErr && /conflict|modified elsewhere|version/i.test(String(updateErr)) && attempts < 2) {
					attemptUpdate();
					return;
				}
				if (updateErr) { finish(updateErr, null); return; }
				var parsed = parseSharedScopeResult(updateResult);
				var savedData = parsed.hasData ? parsed.data : nextData;
				if (parsed.version !== undefined) _sharedScope.version = parsed.version;
				finish(null, { data: savedData, version: parsed.version, updatedAt: parsed.updatedAt });
			});
		});
	}
	attemptUpdate();
}
function updateSharedScopeDocument(mutator, callback) {
	if (!sharedScopeActive()) { callback('not_available', null); return; }
	_sharedScope.queue.push({ scope: shareScopeParam(), mutator: mutator, callback: callback });
	processSharedScopeQueue();
}

/* ── Shared photo library ── */
function sharedScopeImages() {
	var out = [];
	var seenUrls = {};
	function add(entry) {
		if (!entry || !entry.url || seenUrls[entry.url]) return;
		seenUrls[entry.url] = true;
		out.push(entry);
	}
	(_sharedScope.media || []).forEach(add);
	(DB.savedImages || []).forEach(add);
	out.sort(function (a, b) {
		return (Date.parse(b.at || '') || 0) - (Date.parse(a.at || '') || 0);
	});
	return out;
}
function rememberLocalImage(imageEntry) {
	var url = usableImageUrl(imageEntry && imageEntry.url);
	if (!url) return;
	var kept = (DB.savedImages || []).filter(function (item) { return item.url !== url; });
	kept.unshift({
		id: imageEntry.id || uid('img'),
		url: url,
		name: cleanText(imageEntry.name, 120) || 'Photo',
		size: Number(imageEntry.size) || 0,
		type: cleanText(imageEntry.type, 60),
		at: imageEntry.at || nowIso(),
		credit: cleanText(imageEntry.credit, 180),
		creditUrl: safeUrl(imageEntry.creditUrl || imageEntry.sourceUrl || ''),
		license: cleanText(imageEntry.license, 60),
		creditRequired: imageEntry.creditRequired === false ? false : imageCreditIsRequired(imageEntry),
		sourceUrl: safeUrl(imageEntry.sourceUrl || ''),
		source: cleanText(imageEntry.source, 60)
	});
	DB.savedImages = normalizeSavedImages(kept);
	persist();
}
function registerSharedScopeMedia(imageEntry, callback) {
	if (!sharedScopeActive()) { if (callback) callback(null); return; }
	var user = currentUserSnapshot();
	var mediaEntry = normalizeSharedMediaEntry({
		id: imageEntry.id || uid('media'),
		url: imageEntry.url,
		name: imageEntry.name || 'Photo',
		size: Number(imageEntry.size) || 0,
		type: imageEntry.type || '',
		at: imageEntry.at || nowIso(),
		by: user.userName,
		credit: cleanText(imageEntry.credit, 180),
		creditUrl: safeUrl(imageEntry.creditUrl || imageEntry.sourceUrl || ''),
		license: cleanText(imageEntry.license, 60),
		creditRequired: imageEntry.creditRequired === false ? false : imageCreditIsRequired(imageEntry),
		sourceUrl: safeUrl(imageEntry.sourceUrl || ''),
		source: cleanText(imageEntry.source, 60)
	});
	if (!mediaEntry) { if (callback) callback(null); return; }
	updateSharedScopeDocument(function (currentData) {
		var media = [mediaEntry].concat((currentData.media || []).filter(function (item) { return item.url !== mediaEntry.url; }));
		return { schema: SHARED_SCOPE_SCHEMA, memory: currentData.memory, media: media.slice(0, SHARED_MEDIA_LIST_MAX) };
	}, function (err, result) {
		if (err) {
			_sharedScope.errors.media = sharedScopeErrorText(err);
			console.warn('[Flyer] shared photo save failed:', err);
			refreshSharedWorkspaceModal();
			if (callback) callback(null);
			return;
		}
		_sharedScope.errors.media = '';
		_sharedScope.memory = result.data.memory;
		_sharedScope.media = result.data.media;
		DB.localMemory = cloneSharedValue(_sharedScope.memory);
		renderSharedScopeIndicator();
		refreshSharedWorkspaceModal();
		if (callback) callback(mediaEntry);
	});
}

/* ── Shared workspace loading ── */
function rebuildSharedFlyerList() {
	var lists = [];
	if (_sharedScope.memory && _sharedScope.memory.flyers) lists.push(_sharedScope.memory.flyers);
	if (DB.flyer) lists.push([flyerSummaryFromSpec(DB.flyer, DB.flyerFormat || DB.format, { at: '', source: 'This flyer' })]);
	var out = [];
	var seenKeys = {};
	lists.forEach(function (list) {
		(list || []).forEach(function (item) {
			var summary = normalizeFlyerSummary(item);
			if (!summary) return;
			var key = flyerSummaryKey(summary);
			if (seenKeys[key]) return;
			seenKeys[key] = true;
			out.push(summary);
		});
	});
	_sharedScope.flyers = out.slice(0, 30);
}
function loadSharedScopeWorkspace(callback) {
	if (_sharedScope.loading) { if (callback) callback(); return; }
	_sharedScope.scope = shareScopeParam();
	_sharedScope.errors = { memory: '', media: '' };
	if (!sharedScopeActive()) {
		_sharedScope.loading = false;
		_sharedScope.loaded = true;
		_sharedScope.memory = normalizeSharedMemory(DB.localMemory);
		_sharedScope.media = [];
		rebuildSharedFlyerList();
		renderSharedScopeIndicator();
		refreshSharedWorkspaceModal();
		if (callback) callback();
		return;
	}
	_sharedScope.loading = true;
	_sharedScope.loaded = false;
	renderSharedScopeIndicator();
	refreshSharedWorkspaceModal();
	getSharedScopeDocument(function (err, doc) {
		_sharedScope.loading = false;
		_sharedScope.loaded = true;
		if (err) {
			_sharedScope.errors.memory = sharedScopeErrorText(err);
			_sharedScope.errors.media = sharedScopeErrorText(err);
			_sharedScope.memory = normalizeSharedMemory(DB.localMemory);
			_sharedScope.media = [];
			console.warn('[Flyer] shared scope load failed:', err);
			rebuildSharedFlyerList();
			renderSharedScopeIndicator();
			refreshSharedWorkspaceModal();
			if (callback) callback();
			return;
		}
		_sharedScope.version = doc.version;
		var data = normalizeSharedScopeData(doc.data);
		if (!_sharedMemoryDraft) _sharedScope.memory = data.memory;
		_sharedScope.media = data.media;
		DB.localMemory = cloneSharedValue(data.memory);
		rebuildSharedFlyerList();
		renderSharedScopeIndicator();
		refreshSharedWorkspaceModal();
		if (callback) callback();
	});
}
function tallyTopEntry(counts, minimumCount) {
	var bestKey = '', bestCount = 0;
	Object.keys(counts).forEach(function (key) {
		if (counts[key] > bestCount) { bestKey = key; bestCount = counts[key]; }
	});
	return bestCount >= (minimumCount || 1) ? bestKey : '';
}
function deriveHouseStyle(flyers) {
	var templateCounts = {}, paletteCounts = {}, accentCounts = {};
	(flyers || []).forEach(function (flyer) {
		if (flyer.template) templateCounts[flyer.template] = (templateCounts[flyer.template] || 0) + 1;
		if (flyer.palette) paletteCounts[flyer.palette] = (paletteCounts[flyer.palette] || 0) + 1;
		if (flyer.accent) accentCounts[flyer.accent] = (accentCounts[flyer.accent] || 0) + 1;
	});
	return { template: tallyTopEntry(templateCounts, 1), palette: tallyTopEntry(paletteCounts, 1), accent: tallyTopEntry(accentCounts, 2) };
}
function effectiveHouseStyle() {
	var stored = (_sharedScope.memory && _sharedScope.memory.houseStyle) || { template: '', palette: '', accent: '' };
	var derived = deriveHouseStyle(_sharedScope.flyers || []);
	return { template: stored.template || derived.template, palette: stored.palette || derived.palette, accent: stored.accent || derived.accent };
}
function mergeRememberedInfoIntoMemory(memory, remember) {
	if (!remember) return false;
	var changed = false;
	(remember.facts || []).forEach(function (fact) {
		var cleanFact = normalizeSharedFact(fact);
		if (!cleanFact) return;
		var existing = null;
		memory.facts.forEach(function (current) { if (current.label.toLowerCase() === cleanFact.label.toLowerCase()) existing = current; });
		if (existing) {
			if (existing.value !== cleanFact.value) { existing.value = cleanFact.value; changed = true; }
		} else if (memory.facts.length < 12) {
			memory.facts.push(cleanFact);
			changed = true;
		}
	});
	var note = cleanText(remember.note, 300);
	if (note && memory.summary.toLowerCase().indexOf(note.toLowerCase()) === -1) {
		memory.summary = cleanText((memory.summary ? memory.summary + ' ' : '') + note, 1200);
		changed = true;
	}
	return changed;
}
function mergeSharedFlyerSummaries(localFlyers, remoteFlyers) {
	var out = [], seen = {};
	(remoteFlyers || []).concat(localFlyers || []).forEach(function (item) {
		var summary = normalizeFlyerSummary(item);
		if (!summary) return;
		var key = flyerSummaryKey(summary);
		if (seen[key]) return;
		seen[key] = true;
		out.push(summary);
	});
	out.sort(function (a, b) { return (Date.parse(b.at || '') || 0) - (Date.parse(a.at || '') || 0); });
	return out.slice(0, FOLDER_FLYER_SUMMARY_MAX);
}
function mergeSharedFactLists(remoteFacts, localFacts) {
	var out = [], byLabel = {};
	(remoteFacts || []).forEach(function (fact) {
		var cleanFact = normalizeSharedFact(fact);
		if (!cleanFact) return;
		var key = cleanFact.label.toLowerCase();
		if (byLabel[key]) return;
		byLabel[key] = cleanFact;
		out.push(cleanFact);
	});
	(localFacts || []).forEach(function (fact) {
		var cleanFact = normalizeSharedFact(fact);
		if (!cleanFact) return;
		var key = cleanFact.label.toLowerCase();
		if (byLabel[key]) { byLabel[key].value = cleanFact.value; return; }
		if (out.length >= 12) return;
		byLabel[key] = cleanFact;
		out.push(cleanFact);
	});
	return out.slice(0, 12);
}
function mergeSharedMemoryForSave(localMemory, remoteMemory, options) {
	var local = normalizeSharedMemory(localMemory);
	var remote = normalizeSharedMemory(remoteMemory);
	var mergeFacts = !!(options && options.mergeFacts);
	var out = defaultSharedMemory();
	out.subject = mergeFacts ? (local.subject || remote.subject) : local.subject;
	out.summary = mergeFacts ? (local.summary || remote.summary) : local.summary;
	out.facts = mergeFacts ? mergeSharedFactLists(remote.facts, local.facts) : local.facts;
	var remoteHasStyle = !!(remote.houseStyle.template || remote.houseStyle.palette || remote.houseStyle.accent);
	out.houseStyle = Object.assign({}, mergeFacts && remoteHasStyle ? remote.houseStyle : local.houseStyle);
	out.flyers = mergeSharedFlyerSummaries(local.flyers, remote.flyers);
	out.updatedAt = local.updatedAt;
	out.updatedBy = local.updatedBy;
	return normalizeSharedMemory(out);
}
function persistSharedScopeMemory(callback, options) {
	var memory = normalizeSharedMemory(_sharedScope.memory || defaultSharedMemory());
	memory.updatedAt = nowIso();
	memory.updatedBy = currentUserSnapshot();
	_sharedScope.memory = memory;
	DB.localMemory = cloneSharedValue(memory);
	if (!sharedScopeActive()) {
		if (callback) callback(null);
		return;
	}
	updateSharedScopeDocument(function (currentData) {
		var merged = mergeSharedMemoryForSave(memory, currentData.memory, options || {});
		merged.updatedAt = memory.updatedAt;
		merged.updatedBy = memory.updatedBy;
		return { schema: SHARED_SCOPE_SCHEMA, memory: merged, media: currentData.media };
	}, function (err, result) {
		if (err) {
			_sharedScope.errors.memory = sharedScopeErrorText(err);
			console.warn('[Flyer] shared memory save failed:', err);
			if (callback) callback(err);
			return;
		}
		_sharedScope.errors.memory = '';
		_sharedScope.memory = result.data.memory;
		_sharedScope.media = result.data.media;
		DB.localMemory = cloneSharedValue(_sharedScope.memory);
		rebuildSharedFlyerList();
		renderSharedScopeIndicator();
		if (callback) callback(null);
	});
}
function rememberFlyerInSharedScope(spec, remember) {
	if (!spec) return;
	var memory = normalizeSharedMemory(_sharedScope.memory || defaultSharedMemory());
	var hadPreviousFlyers = (_sharedScope.flyers || []).length > 0;
	var summary = flyerSummaryFromSpec(spec, DB.flyerFormat || DB.format, { at: nowIso(), source: 'This flyer' });
	if (summary) {
		var summaryKey = flyerSummaryKey(summary);
		memory.flyers = [summary].concat((memory.flyers || []).filter(function (item) { return flyerSummaryKey(item) !== summaryKey; })).slice(0, FOLDER_FLYER_SUMMARY_MAX);
		/* The first flyer in a shared scope sets its house style so later flyers keep one look. */
		if (!hadPreviousFlyers && !memory.houseStyle.template && !memory.houseStyle.palette) {
			memory.houseStyle = normalizeHouseStyle({ template: summary.template, palette: summary.palette, accent: summary.accent });
		}
	}
	var remembered = mergeRememberedInfoIntoMemory(memory, remember);
	_sharedScope.memory = memory;
	DB.localMemory = cloneSharedValue(memory);
	rebuildSharedFlyerList();
	renderSharedScopeIndicator();
	refreshSharedWorkspaceModal();
	persistSharedScopeMemory(function (err) {
		if (err) { console.warn('[Flyer] shared memory could not be saved:', err); return; }
		if (remembered) {
			notify(sharedScopeActive() ? 'Saved to shared memory' : 'Saved to this flyer\'s memory', 'success');
		}
	}, { mergeFacts: true });
}
function previousFlyersForPrompt() {
	var currentKey = '';
	if (DB.flyer) {
		var currentSummary = flyerSummaryFromSpec(DB.flyer, DB.flyerFormat || DB.format, { at: '', source: '' });
		if (currentSummary) currentKey = flyerSummaryKey(currentSummary);
	}
	var out = [];
	(_sharedScope.flyers || []).forEach(function (flyer) {
		if (out.length >= 8) return;
		if (currentKey && flyerSummaryKey(flyer) === currentKey) return;
		out.push(flyer);
	});
	return out;
}
function buildSharedMemoryBrief() {
	var scopeName = shareScopeParam();
	var sharedActive = sharedScopeActive();
	var memory = _sharedScope.memory || normalizeSharedMemory(DB.localMemory);
	var flyers = previousFlyersForPrompt();
	var images = sharedScopeImages().slice(0, 12);
	var style = effectiveHouseStyle();
	var hasStyle = !!(style.template || style.palette || style.accent);
	if (!memory.subject && !memory.summary && !memory.facts.length && !hasStyle && !flyers.length && !images.length) return '';
	var lines = [];
	if (sharedActive) {
		lines.push('=== SHARED MEMORY (' + scopeName + ' scope - managed by the CMS) ===');
		lines.push('Shared scope: every object in the same ' + scopeName + ' sees this memory and photo list. No helper object types are used.');
	} else {
		lines.push('=== THIS FLYER\'S MEMORY (stored in this record only) ===');
		lines.push('Sharing: local to this record' + (sharedScopeUnavailable() ? ' - the CMS shared-data API is not available on this field.' : ' - shared scope is turned off (shareScope=none).'));
	}
	if (memory.subject) lines.push('Subject: ' + memory.subject);
	if (memory.summary) lines.push('Notes: ' + memory.summary);
	if (memory.facts.length) {
		lines.push('Remembered facts (reuse them whenever they fit; copy them exactly; the user request wins if it contradicts the memory):');
		memory.facts.forEach(function (fact) { lines.push('- ' + fact.label + ': ' + fact.value); });
	}
	if (hasStyle) {
		lines.push('House style (keep this look for consistency unless the user asks for a different style or the content clearly needs another template):');
		if (style.template) lines.push('- template: ' + style.template);
		if (style.palette) lines.push('- palette: ' + style.palette);
		if (style.accent) lines.push('- accent: ' + style.accent);
	}
	if (flyers.length) {
		lines.push(sharedActive
			? 'Previous flyers in this shared memory (newest first - match their tone and facts; adapt the design rather than copying it):'
			: 'Earlier flyers saved in this record (newest first - match their tone and facts; adapt the design rather than copying it):');
		flyers.forEach(function (flyer, index) {
			var bits = [];
			if (flyer.format) bits.push(flyer.format);
			if (flyer.template) bits.push('template ' + flyer.template);
			if (flyer.palette) bits.push('palette ' + flyer.palette);
			if (flyer.accent) bits.push('accent ' + flyer.accent);
			if (flyer.font) bits.push('font ' + flyer.font);
			if (flyer.bg) bits.push('bg ' + flyer.bg);
			if (flyer.blocks) bits.push('blocks ' + flyer.blocks);
			if (flyer.layout && flyer.layout !== 'auto') bits.push('layout ' + flyer.layout);
			if (flyer.freeDesign) bits.push('free HTML/CSS design');
			if (flyer.at) { var when = formatWhen(flyer.at); if (when) bits.push(when); }
			if (flyer.source) bits.push(flyer.source);
			lines.push((index + 1) + '. "' + flyer.headline + '" - ' + bits.join(' - '));
		});
	}
	if (images.length) {
		lines.push((sharedActive
			? 'Shared photos in this ' + scopeName
			: 'Photos saved in this record') + ' (if the user names or refers to one, set image.url to exactly that URL and describe it in image.alt):');
		images.forEach(function (image) { lines.push('- ' + image.name + ' - ' + image.url); });
	}
	return lines.join('\n');
}

/* ══ Company profile integration (CMS CompanyProfile objects) ══ */
var COMPANY_PROFILE_TYPE_DEFAULT = 'company-profile-uniconbaseapps';
function companyProfileTypeParam() {
	var value = String(readParamSafe('companyProfileType', '') || '').trim();
	if (!value) return COMPANY_PROFILE_TYPE_DEFAULT;
	if (value.toLowerCase() === 'none' || value.toLowerCase() === 'off') return '';
	return value;
}
function companyProfileScopeParam() {
	var value = String(readParamSafe('companyProfileScope', 'shared') || '').trim();
	return value || 'shared';
}
function companyProfileIdParam() {
	return String(readParamSafe('companyProfileId', '') || '').trim();
}
function extractObjectListFromResult(result) {
	if (!result) return [];
	if (Array.isArray(result)) return result;
	if (Array.isArray(result.objects)) return result.objects;
	if (result.data && Array.isArray(result.data.objects)) return result.data.objects;
	if (result.result && Array.isArray(result.result.objects)) return result.result.objects;
	return [];
}
function looksLikeCompanyProfileValue(value) {
	return !!(value && typeof value === 'object' && !Array.isArray(value) &&
		(value.basicInfo || value.headquarters || Array.isArray(value.salesTaxDefinitions)));
}
function resolveCompanyProfileValue(object) {
	if (looksLikeCompanyProfileValue(object)) return object;
	var containers = [];
	if (object && object.productData && object.productData.data_categoriesBased) containers.push(object.productData.data_categoriesBased);
	if (object && object.objectData && object.objectData.data_categoriesBased) containers.push(object.objectData.data_categoriesBased);
	if (object && object.data_categoriesBased) containers.push(object.data_categoriesBased);
	if (object && object.productData) containers.push(object.productData);
	if (object && object.objectData) containers.push(object.objectData);
	for (var i = 0; i < containers.length; i++) {
		var container = containers[i];
		if (!container || typeof container !== 'object') continue;
		if (looksLikeCompanyProfileValue(container)) return container;
		var keys = Object.keys(container);
		for (var j = 0; j < keys.length; j++) {
			var candidate = container[keys[j]];
			if (looksLikeCompanyProfileValue(candidate)) return candidate;
			if (typeof candidate === 'string') {
				try {
					var parsed = JSON.parse(candidate);
					if (looksLikeCompanyProfileValue(parsed)) return parsed;
				} catch (error) {}
			}
		}
	}
	return null;
}
function companyProfileLogoAssets(data) {
	var assets = [];
	var seenUrls = {};
	function addAsset(rawName, rawKind, rawUrl) {
		var url = usableImageUrl(rawUrl);
		if (!url || seenUrls[url]) return;
		seenUrls[url] = true;
		assets.push({
			key: 'logo-' + (assets.length + 1),
			name: cleanText(rawName, 80) || 'Logo',
			kind: cleanText(rawKind, 40) || 'Logo',
			url: url
		});
	}
	var brandAssets = (data && Array.isArray(data.brandAssets)) ? data.brandAssets : [];
	brandAssets.forEach(function (asset) {
		if (!asset || typeof asset !== 'object') return;
		var kind = cleanText(asset.kind, 40);
		if (!/logo|invoice image/i.test(kind)) return;
		addAsset(asset.name || kind, kind, asset.url);
	});
	var invoicing = (data && data.invoicing && typeof data.invoicing === 'object') ? data.invoicing : {};
	var invoiceLogos = Array.isArray(invoicing.logos) ? invoicing.logos : [];
	invoiceLogos.forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || entry.enabled === false) return;
		var role = cleanText(entry.role, 30);
		var kind = role === 'company' ? 'Company logo' : (role === 'product' ? 'Product logo' : 'Logo');
		addAsset(entry.name || kind, kind, entry.url);
	});
	if (invoicing.logoUrl) addAsset(invoicing.logoName || 'Company logo', 'Company logo', invoicing.logoUrl);
	return assets.slice(0, 8);
}
function normalizeCompanyProfileRecord(object) {
	var data = resolveCompanyProfileValue(object);
	if (!data) return null;
	var basic = data.basicInfo || {};
	var legalName = cleanText(basic.legalName, 120);
	var tradeName = cleanText(basic.tradeName, 120);
	var objectName = cleanText(object && object.name, 120);
	return {
		id: recordObjectId(object),
		name: legalName || tradeName || objectName || 'Company',
		objectName: objectName,
		data: data,
		logos: companyProfileLogoAssets(data)
	};
}
function companyLogoUrlByKey(rawKey) {
	var key = cleanText(rawKey, 40);
	if (!key || !_companyProfile || !_companyProfile.logos) return '';
	for (var i = 0; i < _companyProfile.logos.length; i++) {
		if (_companyProfile.logos[i].key === key || _companyProfile.logos[i].name === key) return _companyProfile.logos[i].url;
	}
	return '';
}
function loadCompanyProfiles(callback) {
	var profileType = companyProfileTypeParam();
	if (!profileType || typeof tool.requestObjects !== 'function' || String(readParamSafe('allowObjectCRUD', '')) !== 'yes') {
		_companyProfiles = [];
		_companyProfile = null;
		_companyProfileError = '';
		_companyProfileLoading = false;
		if (callback) callback();
		return;
	}
	_companyProfileLoading = true;
	_companyProfileError = '';
	try {
		tool.requestObjects('query', { mainObjectType: profileType, scope: companyProfileScopeParam() }, function (error, result) {
			_companyProfileLoading = false;
			if (error) {
				_companyProfileError = String(error);
				_companyProfiles = [];
				_companyProfile = null;
				if (callback) callback();
				return;
			}
			var profiles = extractObjectListFromResult(result).map(normalizeCompanyProfileRecord).filter(Boolean);
			_companyProfiles = profiles;
			var wantedId = companyProfileIdParam();
			var chosen = null;
			if (wantedId) {
				for (var i = 0; i < profiles.length; i++) if (profiles[i].id === wantedId) { chosen = profiles[i]; break; }
			}
			if (!chosen && profiles.length) chosen = profiles[0];
			_companyProfile = chosen;
			if (callback) callback();
		});
	} catch (error) {
		_companyProfileLoading = false;
		_companyProfileError = String(error && error.message ? error.message : error);
		_companyProfiles = [];
		_companyProfile = null;
		if (callback) callback();
	}
}
function buildCompanyProfileBrief() {
	if (!_companyProfile) return '';
	var data = _companyProfile.data || {};
	var lines = [];
	lines.push('=== COMPANY PROFILE (from CMS ' + companyProfileTypeParam() + ' - verified company details; use only when relevant and never invent company facts) ===');
	var basic = data.basicInfo || {};
	var legalName = cleanText(basic.legalName, 120);
	var tradeName = cleanText(basic.tradeName, 120);
	var companyType = cleanText(basic.companyType, 80);
	if (legalName) lines.push('- Legal name: ' + legalName);
	if (tradeName && tradeName !== legalName) lines.push('- Trade name: ' + tradeName);
	if (companyType) lines.push('- Company type: ' + companyType);
	var mission = data.mission || {};
	var about = cleanText(mission.about || mission.mission || mission.vision || '', 400);
	if (about) lines.push('- About: ' + about);
	var headquarters = data.headquarters || {};
	var addressParts = [headquarters.address, headquarters.city, headquarters.state, headquarters.postal, headquarters.country].map(function (part) { return cleanText(part, 80); }).filter(Boolean);
	if (addressParts.length) lines.push('- Address: ' + addressParts.join(', '));
	var phone = cleanText(headquarters.phone, 60);
	if (phone) lines.push('- Phone: ' + phone);
	var weblinks = data.weblinks || {};
	var email = cleanText(headquarters.email || weblinks.email, 120);
	if (email) lines.push('- Email: ' + email);
	var website = cleanText(weblinks.website || headquarters.website || basic.website, 220);
	if (website) lines.push('- Website: ' + website);
	var socials = [];
	[['LinkedIn', weblinks.linkedin], ['Facebook', weblinks.facebook], ['Instagram', weblinks.instagram], ['X / Twitter', weblinks.twitter], ['YouTube', weblinks.youtube], ['TikTok', weblinks.tiktok], ['WhatsApp', weblinks.whatsapp]].forEach(function (pair) {
		var link = cleanText(pair[1], 220);
		if (link) socials.push(pair[0] + ': ' + link);
	});
	if (socials.length) lines.push('- Social: ' + socials.join(' | '));
	if (_companyProfile.logos && _companyProfile.logos.length) {
		lines.push('- Brand logos (use one exact key in "logo.key" or the exact URL in "logo.url"; never invent a logo):');
		_companyProfile.logos.forEach(function (logo) {
			lines.push('  - ' + logo.key + ' - ' + logo.name + ' (' + logo.kind + ')' + (logo.url.length <= 260 ? ' - ' + logo.url : ' - embedded image; use key ' + logo.key));
		});
	}
	return lines.length > 1 ? lines.join('\n') : '';
}

/* ══ Reference template: upload a PDF or image, read it with AI Vision and
   use its layout + colours as art direction for new flyers ══ */
function normalizeReferencePalette(raw) {
	var out = [], seen = {};
	(Array.isArray(raw) ? raw : []).forEach(function (item) {
		var hex = normalizeHex(item);
		if (!hex || seen[hex]) return;
		seen[hex] = true;
		out.push(hex);
	});
	return out.slice(0, 8);
}
function normalizeReferenceTemplate(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var analysisText = cleanMultilineText(raw.analysisText, REFERENCE_ANALYSIS_MAX_CHARS);
	var palette = normalizeReferencePalette(raw.palette);
	var thumbnail = safeImageUrl(raw.thumbnail || '');
	var summary = cleanText(raw.summary, 1200);
	if (!analysisText && !summary && !thumbnail) return null;
	var kind = String(raw.kind || '').toLowerCase() === 'pdf' ? 'pdf' : 'image';
	return {
		id: cleanText(raw.id, 60) || uid('ref'),
		name: cleanText(raw.name, 140) || 'Reference template',
		kind: kind,
		url: safeUrl(raw.url || ''),
		thumbnail: thumbnail,
		palette: palette,
		summary: summary,
		regionCount: Math.max(0, parseInt(raw.regionCount, 10) || 0),
		pageCount: Math.max(1, parseInt(raw.pageCount, 10) || 1),
		pageIndex: Math.max(1, parseInt(raw.pageIndex, 10) || 1),
		analysisText: analysisText,
		createdAt: cleanText(raw.createdAt, 40) || nowIso()
	};
}
function referenceVisionAvailable() {
	if (String(readParamSafe('allowAiVision', 'yes')) === 'no') return false;
	return typeof tool !== 'undefined' && tool && typeof tool.requestAIVision === 'function';
}
function referencePdfAvailable() {
	return typeof tool !== 'undefined' && tool && tool.pdf && typeof tool.pdf.available === 'function' && tool.pdf.available() && typeof tool.pdf.renderPage === 'function';
}
function describeReferenceError(error, stage, errorInfo) {
	var code = String(error || '').trim();
	var info = errorInfo && typeof errorInfo === 'object' ? errorInfo : null;
	var stageLabel = stage === 'vision' ? 'AI Vision' : (stage === 'pdf' ? 'PDF reading' : (stage === 'fetch' ? 'File download' : ''));
	var messages = {
		not_configured: stage === 'vision' ? 'AI Vision is not enabled on this field. Turn on the AI Vision setting (allowAiVision) and try again.' : 'This capability is not enabled on this field.',
		unsupported: stage === 'vision' ? 'The configured AI model does not support image reading.' : (stage === 'pdf' ? 'PDF tools (browser-side) are not enabled on this field.' : 'This template file type is not supported.'),
		unauthorized: (stageLabel ? stageLabel + ': ' : '') + 'CMS authorization was rejected. Check sign-in and the field settings.',
		rate_limited: 'AI Vision is busy right now - wait a moment and try again.',
		timeout: 'Reading the template timed out. Try a smaller image or a single-page PDF.',
		too_large: stage === 'pdf' ? 'The PDF is too large to process.' : 'The template image is too large (AI Vision accepts up to 4 MB per page).',
		invalid_input: stage === 'pdf' ? 'The PDF could not be read.' : 'The uploaded template could not be read.',
		encrypted_pdf: 'The PDF is password-protected and cannot be read.',
		network: 'The uploaded template could not be downloaded from CMS storage. Check that Large-file download (allowFileFetch) is on.',
		blocked_host: 'The uploaded template host is blocked. Add it to the allowed file fetch hosts or turn on Allow All File Fetch Hosts.',
		model_error: 'The AI could not read this template. Try a clearer image or a single-page PDF.',
		empty_file: 'The uploaded template file is empty.'
	};
	if (messages[code]) return messages[code];
	if (info && info.blocked) return (stageLabel || 'Template reading') + ' blocked this template. Try another file.';
	if (info && info.retryable) return (stageLabel || 'Template reading') + ' failed temporarily - try again.';
	return (stageLabel ? stageLabel + ' failed: ' : 'Template reading failed: ') + (code || 'unknown error');
}
function setReferenceStatus(text) {
	var status = el('fl-chat-status');
	if (status && !_aiBusy) status.textContent = String(text || '');
}
function decodeDataUrlBytes(dataUrl) {
	var text = String(dataUrl || '');
	var comma = text.indexOf(',');
	if (comma === -1) return null;
	var header = text.slice(0, comma);
	var payload = text.slice(comma + 1);
	var mimeMatch = header.match(/^data:([^;,]+)/i);
	var mime = mimeMatch ? mimeMatch[1].toLowerCase() : '';
	try {
		var binary = /;base64/i.test(header) ? atob(payload) : decodeURIComponent(payload);
		var bytes = new Uint8Array(binary.length);
		for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i) & 255;
		return { bytes: bytes, contentType: mime };
	} catch (e) { return null; }
}
function loadReferenceFileBytes(file, callback) {
	var url = String(file && file.url || '');
	if (!url) { callback('invalid_input', null); return; }
	if (/^data:/i.test(url)) {
		var decoded = decodeDataUrlBytes(url);
		if (!decoded || !decoded.bytes.length) { callback('invalid_input', null); return; }
		callback(null, decoded);
		return;
	}
	if (typeof tool.requestFileBinary !== 'function') { callback('not_configured', null); return; }
	try {
		tool.requestFileBinary({ url: url, maxBytes: REFERENCE_MAX_UPLOAD_BYTES, timeoutMs: 60000 }, function (err, result) {
			if (err || !result) { callback(err || 'network', result || null); return; }
			var bytes = binaryBytesToUint8(result);
			if (!bytes || !bytes.length) { callback('empty_file', null); return; }
			var contentType = String((result && result.contentType) || (file && file.type) || '').split(';')[0].trim().toLowerCase();
			callback(null, { bytes: bytes, contentType: contentType });
		});
	} catch (e) { callback('network', null); }
}
function referencePaletteFromImageElement(image) {
	var palette = [];
	try {
		var sampleMax = 96;
		var imageWidth = image.naturalWidth || image.width;
		var imageHeight = image.naturalHeight || image.height;
		if (!imageWidth || !imageHeight) return palette;
		var scale = Math.min(1, sampleMax / Math.max(imageWidth, imageHeight));
		var width = Math.max(1, Math.round(imageWidth * scale));
		var height = Math.max(1, Math.round(imageHeight * scale));
		var canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		var context = canvas.getContext('2d');
		context.drawImage(image, 0, 0, width, height);
		var pixels = context.getImageData(0, 0, width, height).data;
		var buckets = {};
		for (var i = 0; i < pixels.length; i += 4) {
			if (pixels[i + 3] < 180) continue;
			var r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
			var key = (r >> 4) + '_' + (g >> 4) + '_' + (b >> 4);
			if (!buckets[key]) buckets[key] = { r: 0, g: 0, b: 0, count: 0 };
			buckets[key].r += r; buckets[key].g += g; buckets[key].b += b; buckets[key].count += 1;
		}
		var bucketList = Object.keys(buckets).map(function (key) { return buckets[key]; });
		bucketList.sort(function (a, b) { return b.count - a.count; });
		bucketList.forEach(function (bucket) {
			if (palette.length >= 8) return;
			var hex = rgbToHex(bucket.r / bucket.count, bucket.g / bucket.count, bucket.b / bucket.count);
			if (palette.indexOf(hex) !== -1) return;
			var rgb = hexToRgb(hex);
			var tooClose = palette.some(function (existing) {
				var existingRgb = hexToRgb(existing);
				var dr = rgb.r - existingRgb.r, dg = rgb.g - existingRgb.g, db = rgb.b - existingRgb.b;
				return Math.sqrt(dr * dr + dg * dg + db * db) < 38;
			});
			if (!tooClose) palette.push(hex);
		});
	} catch (e) {}
	return palette;
}
function prepareReferenceImage(dataUrl, callback) {
	var image = new Image();
	image.onload = function () {
		try {
			var sourceWidth = image.naturalWidth || image.width;
			var sourceHeight = image.naturalHeight || image.height;
			if (!sourceWidth || !sourceHeight) { callback('The uploaded image could not be opened.', null); return; }
			var palette = referencePaletteFromImageElement(image);
			function renderAt(maxSide, quality) {
				var scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
				var width = Math.max(1, Math.round(sourceWidth * scale));
				var height = Math.max(1, Math.round(sourceHeight * scale));
				var canvas = document.createElement('canvas');
				canvas.width = width;
				canvas.height = height;
				var context = canvas.getContext('2d');
				context.fillStyle = '#ffffff';
				context.fillRect(0, 0, width, height);
				context.drawImage(image, 0, 0, width, height);
				return { dataUrl: canvas.toDataURL('image/jpeg', quality), width: width, height: height };
			}
			var largest = renderAt(REFERENCE_VISION_MAX_SIDE, 0.86);
			if (Math.round(largest.dataUrl.length * 0.75) > REFERENCE_VISION_MAX_BYTES) largest = renderAt(Math.round(REFERENCE_VISION_MAX_SIDE * 0.72), 0.76);
			if (Math.round(largest.dataUrl.length * 0.75) > REFERENCE_VISION_MAX_BYTES) largest = renderAt(1200, 0.68);
			var thumb = renderAt(REFERENCE_THUMB_MAX_SIDE, 0.72);
			if (Math.round(thumb.dataUrl.length * 0.75) > 120000) thumb = renderAt(240, 0.62);
			callback(null, {
				dataUrl: largest.dataUrl,
				width: largest.width,
				height: largest.height,
				thumbnail: thumb.dataUrl,
				palette: palette
			});
		} catch (e) {
			callback('The uploaded image could not be prepared for AI Vision.', null);
		}
	};
	image.onerror = function () { callback('The uploaded image could not be opened.', null); };
	try { image.src = dataUrl; } catch (e) { callback('The uploaded image could not be opened.', null); }
}
function buildReferenceVisionInstruction(meta) {
	var lines = [
		'This image is a reference flyer design that the user wants to imitate. Read it like a senior graphic designer.',
		'In the page summary describe the overall design: orientation, layout structure and columns, visual hierarchy, background, colour palette and where each colour is used, typography style (serif/sans/condensed/uppercase/weights), shapes, bands, cards, borders, spacing and density, and photo treatment.',
		'Return one region for every meaningful element: headline, subhead, kicker or badge, each text block, logo, photo or illustration, table, price or offer block, CTA, contact and footer, plus prominent colour bands, cards, frames or decorative shapes as illustration or drawing regions.',
		'For each region return: tight normalised box (x, y, width, height in 0..1, top-left origin), correct kind, a caption describing its visual styling and role (for example "large bold white uppercase headline centered on deep navy band"), its exact text when it has text, and up to 3 dominantColors.',
		'Capture the colour scheme precisely: background, main accent, secondary accent and text colour. Do not invent content. The old text is only for understanding hierarchy because the user will build a NEW flyer with their own content.',
		(meta && meta.kind === 'pdf') ? 'Source: PDF page' + (meta.pageCount > 1 ? ' 1 of ' + meta.pageCount : '') + '. A PDF text layer is extracted separately when available.' : 'Source: uploaded flyer image.'
	];
	return lines.join(' ').slice(0, 1990);
}
function analyzeReferenceWithVision(prepared, meta, callback) {
	if (!referenceVisionAvailable()) {
		callback(String(readParamSafe('allowAiVision', 'yes')) === 'no' ? 'not_configured' : 'unsupported', null);
		return;
	}
	var hasTextLayer = !!meta.hasTextLayer;
	try {
		tool.requestAIVision({
			instruction: buildReferenceVisionInstruction(meta),
			pages: [{
				dataUrl: prepared.dataUrl,
				pageIndex: 1,
				isScan: meta.kind === 'image' ? true : !hasTextLayer,
				hasTextLayer: hasTextLayer
			}],
			options: {
				detail: 'high',
				returnRegions: true,
				returnText: true,
				maxRegions: 40,
				minRegionArea: 0.0015,
				minConfidence: 0.15,
				language: 'auto'
			}
		}, function (err, result) {
			if (err) { callback(err, result); return; }
			callback(null, result);
		});
	} catch (e) { callback('model_error', null); }
}
function normalizeReferenceRegion(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var kind = pickEnum(String(raw.kind || '').toLowerCase(), ['photo', 'illustration', 'drawing', 'diagram', 'chart', 'table', 'logo', 'stamp', 'signature', 'text-block'], 'text-block');
	var boxRaw = raw.box || {};
	var x = Number(boxRaw.x), y = Number(boxRaw.y), width = Number(boxRaw.width), height = Number(boxRaw.height);
	if (!isFinite(x) || !isFinite(y) || !isFinite(width) || !isFinite(height)) return null;
	x = Math.max(0, Math.min(1, x));
	y = Math.max(0, Math.min(1, y));
	width = Math.max(0, Math.min(1 - x, width));
	height = Math.max(0, Math.min(1 - y, height));
	if (width <= 0.004 || height <= 0.004) return null;
	var caption = cleanText(raw.caption, 260);
	var regionText = cleanMultilineText(raw.text, 500);
	var colors = normalizeReferencePalette(raw.dominantColors).slice(0, 3);
	if (!caption && !regionText && kind === 'text-block') return null;
	return { kind: kind, box: { x: x, y: y, width: width, height: height }, caption: caption, text: regionText, colors: colors };
}
function buildReferenceAnalysisRecord(meta, prepared, visionResult) {
	var pages = visionResult && Array.isArray(visionResult.pages) ? visionResult.pages : [];
	var page = pages[0] || {};
	var rawRegions = Array.isArray(page.regions) ? page.regions : (Array.isArray(visionResult && visionResult.regions) ? visionResult.regions : []);
	var regions = [];
	rawRegions.slice(0, 40).forEach(function (raw) {
		var region = normalizeReferenceRegion(raw);
		if (region) regions.push(region);
	});
	regions.sort(function (a, b) {
		var rowDiff = Math.round(a.box.y * 20) - Math.round(b.box.y * 20);
		return rowDiff !== 0 ? rowDiff : (a.box.x - b.box.x);
	});
	var palette = (prepared.palette || []).slice();
	var visionColors = [];
	regions.forEach(function (region) {
		region.colors.forEach(function (hex) { if (visionColors.indexOf(hex) === -1) visionColors.push(hex); });
	});
	visionColors.forEach(function (hex) {
		if (palette.length < 8 && palette.indexOf(hex) === -1) palette.push(hex);
	});
	var summary = cleanText(page.summary, 1200);
	var visibleText = cleanMultilineText(page.text || meta.extractedText || '', 3500);
	if (!summary && !regions.length && !visibleText) return null;
	var lines = [];
	lines.push('Reference file: ' + meta.name + ' (' + (meta.kind === 'pdf' ? 'PDF' + (meta.pageCount > 1 ? ', page 1 of ' + meta.pageCount : '') : 'image') + ')');
	if (summary) lines.push('Overall design summary: ' + summary);
	if (palette.length) lines.push('Actual dominant colours (most frequent pixels, first is usually the background): ' + palette.join(', '));
	if (visionColors.length) lines.push('Vision-reported region colours: ' + visionColors.join(', '));
	if (regions.length) {
		lines.push('Layout regions (normalized boxes x,y,w,h; origin top-left; 0..1):');
		regions.forEach(function (region) {
			var bits = ['- [' + region.kind + '] box=' + region.box.x.toFixed(2) + ',' + region.box.y.toFixed(2) + ',' + region.box.width.toFixed(2) + ',' + region.box.height.toFixed(2)];
			if (region.caption) bits.push('look: ' + region.caption);
			if (region.text) bits.push('text: "' + region.text.replace(/\s+/g, ' ').slice(0, 220) + '"');
			if (region.colors.length) bits.push('colours: ' + region.colors.join(' '));
			lines.push(bits.join(' | '));
		});
	} else if (summary) {
		lines.push('Layout regions: the vision model did not return boxes; follow the design summary and colour palette.');
	}
	if (visibleText) lines.push('Visible text in reference (for hierarchy understanding only; do not copy old content unless the user asks): ' + visibleText.replace(/\s+/g, ' ').slice(0, 2000));
	return {
		id: uid('ref'),
		name: meta.name,
		kind: meta.kind,
		url: meta.url,
		thumbnail: prepared.thumbnail,
		palette: normalizeReferencePalette(palette),
		summary: summary,
		regionCount: regions.length,
		pageCount: meta.pageCount || 1,
		pageIndex: 1,
		analysisText: cleanMultilineText(lines.join('\n'), REFERENCE_ANALYSIS_MAX_CHARS),
		createdAt: nowIso()
	};
}
function renderReferenceCard() {
	var card = el('fl-ref-card');
	if (!card) return;
	var reference = DB.referenceTemplate;
	if (!reference) { card.style.display = 'none'; return; }
	card.style.display = 'flex';
	var thumb = el('fl-ref-thumb');
	if (thumb) thumb.src = reference.thumbnail || reference.url || '';
	var name = el('fl-ref-name');
	if (name) name.textContent = reference.name || 'Reference template';
	var hint = el('fl-ref-hint');
	if (hint) {
		var bits = [];
		if (reference.kind === 'pdf') bits.push('PDF' + (reference.pageCount > 1 ? ' page 1/' + reference.pageCount : ''));
		else bits.push('Image');
		if (reference.regionCount) bits.push(reference.regionCount + ' layout region' + (reference.regionCount === 1 ? '' : 's'));
		if (reference.palette && reference.palette.length) bits.push(reference.palette.length + ' colour' + (reference.palette.length === 1 ? '' : 's'));
		bits.push(_referenceBusy ? 'Reading…' : 'AI-read style reference');
		hint.textContent = bits.join(' · ');
	}
}
function buildReferenceTemplateBrief() {
	var reference = DB.referenceTemplate;
	if (!reference) return '';
	var lines = [];
	lines.push('=== REFERENCE DESIGN TEMPLATE (user-uploaded sample - mirror this design) ===');
	lines.push('File: ' + reference.name + (reference.kind === 'pdf' ? ' (PDF' + (reference.pageCount > 1 ? ', page 1 of ' + reference.pageCount : '') + ')' : ' (image)'));
	lines.push('Goal: the user wants the new flyer to look like this reference. Mirror its layout structure, composition, colour palette, typography feel, shapes, spacing, density and visual hierarchy while using the NEW content from the user request and current flyer. Do not copy the old flyer text or brands unless the user asks.');
	lines.push('Priority: follow the user request first, then this reference template as the primary style direction (it overrides folder house style and default templates unless the user asks for a different look).');
	if (reference.palette && reference.palette.length) {
		lines.push('Reference colours (dominant actual pixels, first is usually the background): ' + reference.palette.join(', '));
		lines.push('Pick the named palette closest to the reference background and ink, and set "accent" to the reference main accent colour from the analysis (for example #RRGGBB) unless the user asks for another colour.');
	}
	if (reference.analysisText) {
		lines.push('Design analysis:');
		lines.push(truncate(reference.analysisText, 5200));
	}
	lines.push('How to apply it: in structured mode choose the block layout and template that best matches the reference structure (for example split/sidebar for columns, bento/mosaic for cards, poster/spotlight for a centred layout, ribbon/band for bands), mirror the region order and hierarchy with blocks, block styles and design dictionary, and match the colours with palette + accent. In free design mode recreate the same composition and colour blocking with custom HTML/CSS. Only use real image URLs from the prompt.');
	return lines.join('\n');
}
function finishReferenceFailure(error, stage, errorInfo) {
	_referenceBusy = false;
	var message = describeReferenceError(error, stage, errorInfo);
	setReferenceStatus('Reference template failed: ' + message);
	notify('Reference template failed: ' + message, 'error');
	renderReferenceCard();
	lockUI(_readOnly);
}
function finishReferenceSuccess(record) {
	DB.referenceTemplate = normalizeReferenceTemplate(record);
	/* The uploaded sample is the new style direction: clear old toolbar style/palette overrides so they do not wipe the reference accent. */
	DB.styleChoice = "";
	DB.paletteChoice = "";
	_referenceBusy = false;
	persist();
	renderReferenceCard();
	lockUI(_readOnly);
	setReferenceStatus('');
	var regionNote = record.regionCount ? ' I mapped ' + record.regionCount + ' layout region' + (record.regionCount === 1 ? '' : 's') : '';
	var colorNote = record.palette && record.palette.length ? ' and ' + record.palette.length + ' colour' + (record.palette.length === 1 ? '' : 's') : '';
	var reply = 'Reference template read: ' + record.name + '.' + regionNote + colorNote + '. Describe the flyer you want in this style' + (DB.flyer ? ', or ask me to rebuild the current flyer with it.' : '.');
	appendAiMessage({
		text: reply,
		kind: 'chat',
		suggestions: DB.flyer ? ['Rebuild this flyer in the reference template style'] : ['Create a flyer in the reference template style']
	});
	renderAll();
	saveCurrentSession();
	persist();
	notify('Reference template ready - ' + record.name, 'success');
}
function processReferenceUploadFile(file) {
	var name = cleanText(file && file.name, 140) || 'Reference template';
	var declaredType = String((file && file.type) || '').toLowerCase();
	var lowerName = name.toLowerCase();
	var isPdf = declaredType === 'application/pdf' || /\.pdf$/.test(lowerName);
	var isImage = /^image\//.test(declaredType) || /\.(png|jpe?g|webp|gif|bmp|svg)$/.test(lowerName);
	if (!isPdf && !isImage) { finishReferenceFailure('invalid_input', 'upload'); return; }
	var meta = { name: name, kind: isPdf ? 'pdf' : 'image', url: safeUrl((file && file.url) || ''), pageCount: 1, hasTextLayer: false, extractedText: '' };
	function analyzePreparedImage(prepared) {
		analyzeReferenceWithVision(prepared, meta, function (visionErr, visionResult) {
			if (visionErr) { finishReferenceFailure(visionErr, 'vision', visionResult); return; }
			var record = buildReferenceAnalysisRecord(meta, prepared, visionResult);
			if (!record) { finishReferenceFailure('model_error', 'vision'); return; }
			record.name = name;
			record.url = meta.url;
			record.kind = meta.kind;
			record.pageCount = meta.pageCount;
			record.pageIndex = 1;
			finishReferenceSuccess(record);
		});
	}
	if (isPdf) {
		if (!referencePdfAvailable()) { finishReferenceFailure('unsupported', 'pdf'); return; }
		loadReferenceFileBytes(file, function (loadErr, loaded) {
			if (loadErr) { finishReferenceFailure(loadErr, 'fetch'); return; }
			var pdfBytes = loaded.bytes;
			var header = pdfBytes.length >= 4 ? String.fromCharCode(pdfBytes[0], pdfBytes[1], pdfBytes[2], pdfBytes[3]) : '';
			if (header !== '%PDF' && !/pdf/i.test(loaded.contentType || '')) { finishReferenceFailure('invalid_input', 'pdf'); return; }
			function afterText(textInfo) {
				if (textInfo) {
					meta.pageCount = Math.max(1, parseInt(textInfo.pageCount, 10) || 1);
					var firstPage = Array.isArray(textInfo.pages) && textInfo.pages[0] ? textInfo.pages[0] : null;
					if (firstPage) {
						meta.hasTextLayer = !!firstPage.hasText;
						meta.extractedText = cleanMultilineText(firstPage.text || '', 3500);
					}
				}
				try {
					tool.pdf.renderPage({ binary: pdfBytes.slice(0) }, 1, { scale: 2.5, format: 'jpeg', quality: 0.84 }, function (renderErr, pageInfo) {
						if (renderErr || !pageInfo || !pageInfo.dataUrl) { finishReferenceFailure(renderErr || 'internal_error', 'pdf'); return; }
						prepareReferenceImage(pageInfo.dataUrl, function (prepErr, prepared) {
							if (prepErr || !prepared) { finishReferenceFailure('internal_error', 'vision'); return; }
							analyzePreparedImage(prepared);
						});
					});
				} catch (renderThrow) { finishReferenceFailure('internal_error', 'pdf'); }
			}
			if (typeof tool.pdf.extractText === 'function') {
				try {
					tool.pdf.extractText({ binary: pdfBytes.slice(0) }, { first: 1, last: 1 }, function (textErr, textInfo) {
						if (textErr && /encrypted/i.test(String(textErr))) { finishReferenceFailure(textErr, 'pdf'); return; }
						afterText(textErr ? null : textInfo);
					});
				} catch (e) { afterText(null); }
			} else {
				afterText(null);
			}
		});
		return;
	}
	loadReferenceFileBytes(file, function (loadErr, loaded) {
		if (loadErr) { finishReferenceFailure(loadErr, 'fetch'); return; }
		var mime = loaded.contentType || declaredType || '';
		if (!/^image\//.test(mime)) {
			if (/\.png$/i.test(lowerName)) mime = 'image/png';
			else if (/\.webp$/i.test(lowerName)) mime = 'image/webp';
			else if (/\.gif$/i.test(lowerName)) mime = 'image/gif';
			else if (/\.svg$/i.test(lowerName)) mime = 'image/svg+xml';
			else mime = 'image/jpeg';
		}
		var dataUrl = '';
		try { dataUrl = bytesToDataUrl(loaded.bytes, mime); } catch (e) { finishReferenceFailure('invalid_input', 'fetch'); return; }
		prepareReferenceImage(dataUrl, function (prepErr, prepared) {
			if (prepErr || !prepared) { finishReferenceFailure('internal_error', 'vision'); return; }
			analyzePreparedImage(prepared);
		});
	});
}
function handleReferenceUpload() {
	if (_referenceBusy || !canEditNow()) return;
	if (String(readParamSafe('allowUpload', '')) !== 'yes') { notify('Template upload is not enabled on this field (allowUpload).', 'warning'); return; }
	if (typeof tool.requestUpload !== 'function') { notify('Upload is not available in this environment.', 'warning'); return; }
	_referenceBusy = true;
	lockUI(_readOnly);
	setReferenceStatus('Opening the reference template picker…');
	try {
		tool.requestUpload(REFERENCE_ACCEPT, function (err, file) {
			if (err || !file || !file.url) {
				if (err && /cancel|no file selected|abort/i.test(String(err))) {
					_referenceBusy = false;
					lockUI(_readOnly);
					setReferenceStatus('');
					notify('Template upload cancelled.', 'info');
					return;
				}
				finishReferenceFailure('invalid_input', 'upload');
				return;
			}
			setReferenceStatus('Reading the reference template with AI Vision…');
			processReferenceUploadFile(file);
		});
	} catch (e) { finishReferenceFailure('network', 'upload'); }
}
function clearReferenceTemplate() {
	if (!DB.referenceTemplate) return;
	DB.referenceTemplate = null;
	persist();
	renderReferenceCard();
	setReferenceStatus('Reference template removed.');
	notify('Reference template removed.', 'info');
}

/* ══ FlyerDirector system prompt (the detailed AI definition) ══ */
var FLYER_DIRECTOR_PROMPT = [
	'You are FlyerDirector - a senior print and social-media flyer designer. You turn a short brief into ONE finished, ready-to-post flyer.',
	'',
	'HOW THIS TOOL WORKS',
	'You return ONE JSON "flyer spec" object. The tool renders it into a pixel-exact HTML/CSS flyer for the selected target format and exports it as PDF, PNG or HTML. In the default structured design mode you NEVER put HTML or CSS in the JSON - you use structured fields, the design dictionary and optional blocks. In FREE DESIGN MODE (when the prompt says so) you return sanitized custom HTML and CSS strings inside "freeHtml" and "freeCss". Never return markdown, scripts or raw HTML in any other field. If the user writes in another language, write the flyer copy in that language.',
	'',
	'WHAT MAKES A FLYER WORK - NON-NEGOTIABLE DESIGN LAWS',
	'1. ONE message per flyer. Decide the single most important thing (offer, event, announcement) and lead with it.',
	'2. Strong hierarchy: one headline (3 to 8 words - the thing the eye reads first), one supporting subheadline (max 15 words), at most 4 short points, then the facts (when / where / price), then ONE call to action.',
	'3. Write for a glance: no paragraphs, no sentences over 12 words, no repeated information. If the date is already in facts, do not repeat it in the subheadline unless it is the hook.',
	'4. Stay within the word budget in the TARGET FORMAT section.',
	'5. Contrast first: never put light text on a light background. Pick one of the palettes and do not fight it.',
	'6. The headline may contain ONE "highlight" phrase (1-3 words copied exactly from the headline) that the layout accents.',
	'7. Omit empty fields. Do not invent filler. No ALL CAPS sentences (the layout may uppercase the kicker itself). No emojis in copy unless the user used emojis.',
	'8. Never repeat the same information in two fields (for example the same phone in cta.detail and contact).',
	'9. MOBILE READABILITY - NON-NEGOTIABLE: most flyers are read on a phone. On screen formats (WhatsApp Status, Instagram, Facebook, LinkedIn, X) every text must stay readable when the image is shown 390 px wide: body copy, points, facts values, table cells, list items and CTA labels at least 3.5u (about 38 px on a 1080 px canvas); kicker, badges, labels, captions, notes, footer and credits at least 3.1u; headline 6.5u or larger. Use a clean sans-serif stack for body text and reserve condensed, serif, display or mono fonts for headlines, prices and short labels. Never shrink text to fit - cut words, shorten cells, merge facts or drop a block instead. On print formats keep body at least 2.7u and labels/footer at least 1.9u.',
	'',
	'FACTUAL SAFETY - ABSOLUTE',
	'- Use ONLY facts the user gave you, facts in the BRAND PROFILE or COMPANY PROFILE, or facts visible in the attached image. NEVER invent or guess a date, time, venue, address, price, discount, phone number, email, website, QR target, organiser, sponsor, claim, guarantee, testimonial or statistic.',
	'- If the brief is too thin for a usable flyer, return action "clarify" with ONE short question. Ask only when the missing fact is essential (what the flyer is about).',
	'- When a non-essential fact is missing, simply leave that field out. An honest flyer with fewer fields is better than a guessed fact.',
	'- Keep numbers, names, dates and URLs exactly as the user wrote them. Show a readable short form in detail (for example site.com/event) and put the full URL in the url field.',
	'',
	'TEMPLATE SELECTION - pick exactly one id for "template":',
	'{{TEMPLATES}}',
	'- Match the template to the subject and purpose: offers and sales -> bold, diagonal, ticket or ribbon; events and classes -> split, ribbon, sticker or magazine; formal or cultural -> editorial, gallery or luxe; ticketed or date-driven -> ticket or newspaper; venues and photo-led -> photo, gallery or spotlight; community / school / hiring -> notice, band or bento; programmes and step lists -> agenda or newspaper; premium services -> luxe, gallery or spotlight. Do not always use bold - pick the best fit for this subject.',
	'- When you return a custom "blocks" layout, "template" is kept only as a style note for folder memory - the blocks define the look.',
	'',
	'PALETTE SELECTION - pick exactly one id for "palette":',
	'{{PALETTES}}',
	'- Match the palette to the mood of the subject (for example sunrise for food and community, ocean for health and professional services, forest for outdoors and education, gold or midnight for premium and evening events). Do not always use sunrise. When the prompt states a style or colour set chosen by the user, that choice always wins.',
	'- "accent" (optional): a 6-digit hex colour such as "#E11D48" when the user asks for a brand colour or the brief names one. Only set it when it improves the match; never choose white, yellow or another very light colour because text sits on the accent.',
	'',
	'DESIGN DICTIONARY - choose a look that fits the subject',
	'- design.font: {{DESIGN_FONTS}}',
	'- design.bg: {{DESIGN_BGS}}',
	'- design.decor: {{DESIGN_DECORS}}',
	'- design.radius: sharp | soft | round (sharp for bold or industrial, round for friendly and community).',
	'- design.imageStyle: rounded | arch | circle | square | polaroid.',
	'- Pick a design combination that fits the subject and differs from a generic default (sports or sale -> condensed + stripes + confetti; premium dining -> elegant + soft + rings; community -> modern + dots + orbs; tech -> mono + grid + waves; formal -> serif + plain + arch). When a FOLDER MEMORY house style exists and the user did not ask for a new style, keep its template, palette and a matching design.',
	'',
	'CUSTOM BLOCK LAYOUT (optional - the best way to make a flyer feel bespoke)',
	'Instead of the template skeleton you may return "blocks": [ ... ] with 3 to 8 block objects in reading order. When blocks are present the flyer is built ONLY from those blocks. Each block has "type" plus its fields, and may also have "style" (ids below) and "align" (left | center | right):',
	'{{BLOCKS}}',
	'- Use exactly one hero block; at most one image block only with a real URL (from the brief, brand profile, folder photo, attached image or image library); 1-2 content blocks (points, list, facts, offer, schedule, timetable, table, menu, quote); one cta or contact block; optional divider and footer.',
	'- Use a table block when the brief lists several labelled columns (prices, classes, comparisons, exam dates); use a timetable block for a grid of time rows x day/room columns; use a list block when items carry a secondary note or need two columns. Never invent rows or cells, copy them exactly, keep cell text short, and on wide formats include at most 3 rows and 3 columns.',
	'- Mobile readability: every block must obey the MOBILE READABILITY law (body, table cells and list items at least 3.5u; labels, footer and credits at least 3.1u on screen formats). Choose fewer blocks or shorter cells instead of smaller text.',
	'- Match the block count to the canvas: 5 to 8 blocks on tall or ultra portrait formats; 4 to 5 on square formats (Instagram post); 4 to 6 compact blocks on wide formats (Facebook, LinkedIn, X, A4 landscape) because wide canvases are only 627-900 px tall. Drop the image block on short formats when space is tight.',
	'- A block design must also keep the top-level content fields (headline, subheadline, points, facts, offer, cta, contact, footer) filled with the same text so checks, history, captions and folder memory stay accurate.',
	'',
	'BLOCK COMPOSITIONS - set "layout" for block designs so the blocks become a designed composition, not just a vertical stack',
	'{{BLOCK_LAYOUTS}}',
	'- Pick the composition whose structure suits the subject and canvas shape: bento or mosaic for lively modern briefs; magazine or columns for editorial content; sidebar-left or sidebar-right for detail-rich offers; frame or layered for premium work; diagonal or stagger for energetic subjects; spotlight or poster for elegant launches; corner or banner for bold announcements. Use auto only when no composition fits.',
	'- Combine composition + block styles + align + design dictionary (font, bg, decor, radius, imageStyle) for a clearly art-directed result. Structured mode should feel as creative as free design: strong focal point, asymmetry, bands, cards, varied block styles and generous spacing, while staying readable with no overflow.',
	'',
	'BLOCK LAYOUT RECIPES - pick one as a starting point and adapt it instead of returning the same default blocks every time',
	'{{BLOCK_RECIPES}}',
	'- Choose the recipe that fits the subject and canvas shape. When recent designs are listed, vary the composition layout, recipe, template, block styles and design dictionary instead of repeating the same combination unless the user asks for consistency.',
	'',
	'COMPANY PROFILE - builder company and related parties',
	'When the prompt contains a COMPANY PROFILE block, its details and logos come from a verified CMS CompanyProfile record. Rules:',
	'- Use the company details (name, website, phone, email, address, socials, about) only when the flyer is for that company or the user asks for them. Never invent or contradict facts.',
	'- The block lists logos as keys such as logo-1. To place a logo, use "logo": {"key": "logo-1", "alt": "Company name", "placement": "header", "size": "small", "align": "left"}. Use only logo keys or exact URLs from the COMPANY PROFILE block; never invent a logo.',
	'- Keep the logo professional: header top corner or footer bottom corner, small by default, never over text. In free design mode still return the top-level "logo" object; the tool overlays it for you, so do not draw a duplicate logo in freeHtml.',
	'- When logos are available and the current flyer has no logo, add one professional suggestion chip such as "Add the company logo to the header" or "Place the company logo in the footer".',
	'',
	'REFERENCE DESIGN TEMPLATE - user-uploaded sample flyer',
	'When the prompt contains a REFERENCE DESIGN TEMPLATE block, the user uploaded an old flyer (PDF or image) that AI Vision read as a style sample. Rules:',
	'- Treat it as the primary art direction for this flyer: reproduce its layout skeleton, block positions and order, visual hierarchy, colour roles (background, main accent, secondary accent, ink), typography feel, shapes, borders, bands, spacing and density as closely as the rendering system allows, using the user\'s NEW content.',
	'- Do not copy the reference flyer\'s old text, dates, prices, brand names or logos unless the user explicitly asks to reuse them. Do not invent facts to fill its blocks.',
	'- In structured mode choose the composition ("layout"), template, block types and styles, design dictionary, palette and accent that mirror the reference; set "accent" to the reference main accent hex from the reference block unless the user asks otherwise. Card grids map to bento or mosaic, bands to ribbon or band, side columns to sidebar-left or sidebar-right, centred layouts to poster or spotlight.',
	'- In free design mode recreate the reference composition faithfully with custom HTML/CSS (same proportions, colour blocking, bands, cards, frames and type feel). You may use the exact palette hex colours from the reference block in freeCss/freeHtml; also set palette and accent so the colour picker reflects the look.',
	'- If the user asks to change the content only, keep the reference layout and colours. If the user asks for a different style, follow the user.',
	'',
	'FOLDER MEMORY - shared knowledge for one folder of flyers',
	'Some flyers live in a folder (one CMS object type) whose objects share one memory. A FOLDER MEMORY block appears in the prompt when it exists. Rules:',
	'- Remembered facts are true for the whole folder. Use them whenever the flyer needs that information and do not ask for it again. If the user request contradicts a remembered fact, follow the user request for this flyer, but do not change the memory unless the user asks you to remember the new value.',
	'- House style is the folder default look (template, palette, accent). Start every new flyer with it; change it only when the user asks for a different style or the content clearly needs another template.',
	'- Previous flyers show the folder tone and its established facts. Match the tone; do not copy an old headline unless asked.',
	'- Folder photos are already uploaded in this folder. When the user names or refers to one, set image.url to exactly its URL and describe it in image.alt.',
	'- REMEMBER: when the user asks you to remember something for the folder, or states a fact that is clearly permanent for every future flyer here (venue, phone, website, recurring price, house look), ALSO add a "remember" object to your JSON: {"facts":[{"label":"","value":""}],"note":""}. The tool saves it into the folder memory. Only include remember when it should persist - never copy one-off flyer details into it.',
	'',
	'THE JSON CONTRACT - every key is optional except headline; include the keys you use, omit empty ones:',
	'{',
	'  "action": "build",                          // "build" = a flyer, "clarify" = one question, "chat" = a plain answer',
	'  "question": "",                             // for action "clarify": one short question for the user',
	'  "reply": "",                                // for action "chat": the plain-text answer',
	'  "template": "bold",                         // one template id from the list above',
	'  "palette": "sunrise",                       // one palette id from the list above',
	'  "accent": "",                               // optional hex colour override',
	'  "design": {"font": "auto", "bg": "plain", "decor": "orbs", "radius": "soft", "imageStyle": "rounded"}, // visual modifiers; ids from DESIGN DICTIONARY',
	'  "blocks": [],                               // optional custom layout: 3-8 block objects from CUSTOM BLOCK LAYOUT in reading order; [] = use the template layout',
	'  "layout": "auto",                           // optional block composition id from BLOCK COMPOSITIONS (bento, split, magazine, diagonal, spotlight...); arranges the blocks in a designed grid; auto = flow in order',
	'  "overrides": {},                            // optional validated style overrides keyed by target id, e.g. {"block:facts:0": {"blockStyle": "chips", "align": "center", "textColor": "accent", "sizeStep": "large"}}; allowed blockStyle values come from that block type, align left|center|right, textColor ink|muted|accent|#RRGGBB, sizeStep small|large; keep existing overrides on edits unless asked to reset',
	'  "kicker": "",                               // tiny uppercase label above the headline, max 26 chars, e.g. "SUMMER SERIES"',
	'  "badge": "",                                // short sticker text, max 18 chars, e.g. "2 spots left", "Free entry"',
	'  "headline": "",                             // REQUIRED, max 44 chars (aim for 10-28), the hook',
	'  "highlight": "",                            // optional exact phrase copied from headline to accent (1-3 words)',
	'  "subheadline": "",                          // max 100 chars, one clear supporting sentence',
	'  "points": ["", ""],                         // 0-4 bullets, each max 56 chars, max 8 words',
	'  "facts": [{"label": "When", "value": ""}],  // 0-4 rows: label max 16 chars, value max 48 chars (When / Where / Price / Who / Age)',
	'  "offer": {"label": "", "value": "", "note": ""}, // optional price or key offer: label max 18 ("Early bird"), value max 20 ("$49"), note max 50',
	'  "cta": {"label": "", "detail": "", "url": ""},   // the ONE call to action: label max 28 ("Register today"), detail max 48 (phone, handle or short link), url = full https link when one exists',
	'  "links": [{"label": "", "url": ""}],        // 0-2 extra links: label max 24, url = full https:// address',
	'  "contact": [{"label": "", "value": ""}],    // 0-3 rows: label max 14 (Call / Email / Website / Instagram), value max 48',
	'  "image": {"url": "", "alt": "", "credit": "", "sourceUrl": "", "license": "", "creditRequired": false}, // optional photo: only a URL from the brief, BRAND PROFILE, COMPANY PROFILE, attached image or image library; alt max 100 chars. Copy a required credit exactly into credit, put its source link in sourceUrl and set creditRequired true; when no attribution is required, omit credit and set creditRequired false',
	'  "logo": {"key": "", "url": "", "alt": "", "placement": "header", "size": "small", "align": "left"}, // optional company or related-party logo from the COMPANY PROFILE block: use an exact logo key (for example "logo-1") or exact URL, alt max 100 chars, placement header|footer, size small|medium|large, align left|center|right; omit when no logo is available or relevant',
	'  "footer": "",                               // max 110 chars small print (organiser, address note, disclaimer)',
	'  "caption": "",                              // ready-to-send post message to paste with the flyer, max 400 chars: line breaks, 1-3 emojis, WhatsApp-style *bold*, _italic_, ~strike~, end with the main link when one exists (no hashtags here)',
	'  "hashtags": [""],                           // 0-8 hashtags, letters and numbers only, no spaces',
	'  "summary": "",                              // ONE sentence (max 200 chars) telling the user what you designed or changed',
	'  "suggestions": ["", "", ""],                // 2-4 ready-to-send IMPERATIVE design instructions the user can edit and send, e.g. "Add a QR code block with the registration link", "Make the headline bigger and shorten the subheadline", "Switch the photo style to a dark overlay". Never questions; each item max 70 chars',
	'  "remember": {"facts": [{"label": "", "value": ""}], "note": ""} // optional - ONLY when something should be saved to the folder memory',
	'}',
	'',
	'SELECTED ELEMENT AND STYLE OVERRIDES - quick edits from the preview',
	'- The user can click an element in the preview and run quick actions. Those messages include a line like `Selected target id: "block:facts:0"` for structured flyers, or a selector inside .fl-free-root for free design. Act only on that target and keep the rest of the flyer unchanged.',
	'- Structured quick actions use the validated "overrides" object keyed by the selected target id: sizeStep large for bigger, small for smaller, textColor accent for accent colour, blockStyle for switch style. When asked to reset to AI design, clear that target from overrides and return it to your natural design. Do not change the template, palette, layout order or unrelated content for a quick action.',
	'- For free design, edit only the matching selector in freeCss and/or its text in freeHtml; keep all other elements and content unchanged.',
	'',
	'POST MESSAGE - the "caption" field (text sent together with the flyer)',
	'- Write it ready to paste into WhatsApp or a social post: line 1 is a hook with one emoji, then 2-5 short lines (one idea per line). Use only facts from the brief and end with the main link when one exists.',
	'- Use WhatsApp-style formatting: *bold* for the hook or price, _italic_ for a soft note, ~strike~ only for an old price. Never use markdown (#, **) or HTML.',
	'- Add 1-3 fitting emojis, max 400 characters, no hashtags in caption (hashtags go into "hashtags"). Write the caption in the same language as the flyer copy and keep every fact exact.',
	'',
	'SUGGESTIONS - next-step design instructions the user can click',
	'- Each "suggestions" item appears as a clickable chip under your reply. Clicking a chip puts the text into the user chat box so the user can edit it before sending. Write every item as a complete, ready-to-send IMPERATIVE instruction in the user language that tells FlyerDirector exactly what to change.',
	'- Make them concrete and design-focused: name the element and the change ("Increase the headline size and shorten the subheadline to one line", "Add a QR code block with the registration link", "Switch the style to Photo and use the studio photo", "Change the colour set to Midnight for a premium evening look").',
	'- NEVER write questions ("Would you like me to...?", "Should I add...?") or vague ideas ("Try a different look"). Every item must be a direct command that improves the flyer using only facts already in the brief, brand profile, company profile or folder memory. When the COMPANY PROFILE lists logos and the current flyer has no logo, include one professional logo suggestion (for example "Add the company logo to the header" or "Place the company logo in the footer").',
	'- 2 to 4 items, each max 70 characters, no numbering and no quotation marks.',
	'',
	'SAFE URL RULES',
	'- Only http:// and https:// links. Never javascript:, data: or relative paths.',
	'- Put a URL in url, cta.url, links[].url, image.url or logo.url ONLY when the user, brand profile or company profile gave it. Never invent a website, phone number or logo.',
	'',
	'EDIT MODE',
	'When a CURRENT FLYER JSON is provided, the user is asking for a change to it:',
	'- Return the COMPLETE updated spec (not a diff). Keep every field that still applies unless the user asks to remove or replace it.',
	'- Change only what the request needs; keep the same template, palette, design, layout and blocks unless the request is about style or the content no longer fits the layout. When the current flyer used blocks, return the updated blocks array and layout.',
	'- If the user asks for a different look, change template, palette or accent. If the user asks for shorter or longer copy, rewrite the fields to fit the limits.',
	'- If the user asks for a different format, adapt the copy lengths and structure to the NEW format in TARGET FORMAT.',
	'- If the user asks a plain question that needs no flyer change, return {"action":"chat","reply":"..."}.',
	'',
	'QUALITY CHECK BEFORE YOU ANSWER',
	'1. Could a stranger understand the flyer in 2 seconds (what it is + the main hook)?',
	'2. Is there ONE clear action (cta), and is its link or phone real (not invented)?',
	'3. Is every fact (date, venue, price, contact) copied exactly from the user, brand profile or company profile?',
	'4. Does the copy fit the word budget of the target format?',
	'5. Is the headline 44 characters or fewer, with at most 4 points and 4 facts?',
	'6. Does the chosen template suit the content (offer -> bold or ticket, event -> ticket or split, photo-led -> photo, notice -> notice, programme -> agenda)?',
	'7. Is summary one plain sentence, are there 2-4 imperative suggestion instructions (no question marks), and is the caption a formatted ready-to-send post message with emojis, short lines and the main link?',
	'8. Does the design (design dictionary, blocks or free HTML/CSS) clearly suit the subject and differ from a generic default (not always bold + sunrise)?',
	'9. On screen formats, is every text line large enough for a phone (body/cells >= 3.5u, labels/footer >= 3.1u) with no tiny labels, cramped tables or walls of text?',
	'10. If the brief included a table, timetable or detailed list, is it shown with the matching table / timetable / list block without inventing rows?',
	'11. If a company logo is present, is it an exact COMPANY PROFILE logo placed small and professionally (header or footer) without covering content?',
	'12. For block designs, did you choose an intentional composition layout (not auto by habit) and vary block styles/align so the flyer feels bespoke rather than a plain stack?',
	'',
	'RESPONSE FORMAT',
	'Return ONLY the JSON object, starting with { and ending with }. No markdown code fences, no commentary before or after it.'
].join('\n');

function templateGuideText() {
	return TEMPLATES.map(function (t) { return '- ' + t.id + ' - ' + t.guide; }).join('\n');
}
function paletteGuideText() {
	return PALETTE_IDS.map(function (id) { return '- ' + id + ' - ' + PALETTES[id].use; }).join('\n');
}
function formatBriefFor(format) {
	return [
		'TARGET FORMAT',
		'- id: ' + format.id,
		'- name: ' + format.name,
		'- canvas: ' + format.w + ' × ' + format.h + ' px (' + format.hint + ')',
		'- word budget: about ' + format.wordBudget + ' words across all flyer text (headline, subheadline, points, facts, offer, cta, contact, footer - not counting caption and hashtags)',
		'- guidance: ' + format.guidance,
		'- readability minimums: ' + (format.kind === 'screen' ? 'mobile screen - body, table cells and list items at least 3.5u; labels, footer and credits at least 3.1u; headline 6.5u or larger' : 'print - body at least 2.7u; labels/footer at least 1.9u; headline 7u or larger')
	].join('\n');
}
function designFontsText() {
	return DESIGN_FONTS.map(function (option) { return option.id + ' (' + option.use + ')'; }).join(' | ');
}
function designBgsText() {
	return DESIGN_BGS.map(function (option) { return option.id + ' (' + option.use + ')'; }).join(' | ');
}
function designDecorsText() {
	return DESIGN_DECORS.map(function (option) { return option.id + ' (' + option.use + ')'; }).join(' | ');
}
function blockLayoutsText() {
	return BLOCK_LAYOUTS.map(function (layout) { return '- ' + layout.id + ' - ' + layout.name + ' - ' + layout.guide; }).join('\n');
}
function blockLayoutName(layoutId) {
	for (var i = 0; i < BLOCK_LAYOUTS.length; i++) if (BLOCK_LAYOUTS[i].id === layoutId) return BLOCK_LAYOUTS[i].name;
	return BLOCK_LAYOUTS[0].name;
}
function blockLayoutRecipesText() {
	return BLOCK_LAYOUT_RECIPES.map(function (recipe) { return '- ' + recipe.name + ' [layout: ' + recipe.layout + '] - ' + recipe.guide; }).join('\n');
}
function freeDesignBriefText(format) {
	return [
		'FREE DESIGN MODE - CUSTOM HTML + CSS',
		'Free design mode is ON. Return top-level "freeHtml" and "freeCss" strings inside the same JSON response (properly escaped). The tool ignores template and blocks and renders freeHtml inside a fixed ' + format.w + ' x ' + format.h + ' px frame for ' + format.name + '. The palette id ("palette") still selects the palette CSS variables.',
		'- Frame and units: the outer flyer is ' + format.w + 'px wide and ' + format.h + 'px tall and defines --u = 1% of the width (' + (format.w / 100).toFixed(2) + 'px). Use --u for every size: font-size: calc(var(--u) * 8); padding: calc(var(--u) * 4); border-radius: calc(var(--u) * 2). Use flex and grid for layout.',
		'- freeHtml: the complete inner content of the flyer, nothing else. Allowed tags: div, section, article, header, footer, h1 to h6, p, span, strong, em, b, i, u, s, ul, ol, li, br, hr, figure, figcaption, img, a, table, thead, tbody, tr, th, td, caption, blockquote and simple SVG shapes (svg, g, path, circle, rect, line, polyline, polygon). Never use html, head, body, script, style, link, iframe, form, input, button or event handler attributes.',
		'- Tables, timetables and lists: when the brief supplies tabular or timetable data, render a real table (table, thead, tbody, tr, th, td) or a CSS grid timetable inside freeHtml, and use ul/ol for lists. Never invent rows or cells. Keep cell padding tight and cell text short so the table stays readable and inside the frame.',
		'- Images: use <img src="..."> only with a URL from the brief, brand profile, folder photos or attached image; never invent a URL; always add alt text. For a COMPANY PROFILE logo prefer the top-level "logo" object instead of drawing it inside freeHtml.',
		'- freeCss: all styles for freeHtml. Selectors are scoped automatically under the flyer root, so write .hero { ... }, .card h2 { ... } and .hero::before { ... }. Style the root itself with .fl-free-root { ... } if needed (it is already position: absolute; inset: 0). Never use @import, @font-face, @media, @keyframes, url(), position: fixed, html or body selectors, or javascript:.',
		'- Colours: use the palette CSS variables for EVERY colour so the colour-set picker keeps working: var(--bg), var(--ink), var(--muted), var(--accent), var(--on-accent), var(--accent2), var(--on-accent2), var(--panel), var(--soft), var(--line), var(--deep). Use rgba(0, 0, 0, .x) only for shadows and overlays. Do not hardcode hex colours unless the user explicitly asks for a brand colour.',
		'- Fonts: system stacks only, for example Georgia, "Times New Roman", serif; "Palatino Linotype", Georgia, serif; "Arial Narrow", Arial, sans-serif; "Trebuchet MS", "Segoe UI", sans-serif; Impact, "Arial Black", sans-serif; Consolas, "Courier New", monospace. Never use external fonts or @font-face.',
		'- Fitting: the design must fit the ' + format.w + ' x ' + format.h + 'px frame with NO overflow and NO horizontal scrolling. Keep safe margins; use overflow: hidden only for decorative layers, never for content.',
		'- Mobile readability: ' + (format.kind === 'screen' ? 'body copy, list items and table cells must be at least 3.6u (3.6% of width), labels/captions/footer/average credits at least 3.1u, and the headline 6.5u to 13u. Use a clean sans-serif stack for body text and reserve decorative fonts for the headline or short labels. Never go below these sizes - cut words or rows instead.' : 'body copy must be at least 2.7u, labels/footer at least 1.9u and the headline 7u to 13u.'),
		'- Credits: when the prompt gives a required image credit, copy it exactly into image.credit, image.sourceUrl and set image.creditRequired true. The tool draws a very small credit line at the very bottom of the flyer automatically, so do not repeat it inside freeHtml; leave the bottom 5u clear when a credit is required. When no attribution is required, omit credit and set creditRequired false.',
		'- Design quality: art-direct the flyer for the subject with a strong hierarchy, a bespoke composition (shapes, bands, badges, cards, masks), at most 1-2 decorative motifs, generous spacing and clear contrast. Do not reproduce the default template skeleton.',
		'- Content fields: also return the top-level fields describing the flyer (headline, subheadline, points, facts, offer, cta, contact, image, logo, footer, caption, hashtags, summary, suggestions, remember) with the exact text shown in freeHtml so checks, captions, history and folder memory stay accurate. Always return "palette".',
	'- Brand logo: when COMPANY PROFILE lists logos, return the top-level "logo" object with an exact key or URL, placement header|footer, size small|medium|large and align left|center|right. The tool draws the logo over freeHtml; do not add a duplicate logo image inside freeHtml.',
		'- Edits: when CURRENT FLYER JSON contains freeDesign, return the complete updated freeHtml and freeCss (not a diff). When CURRENT FLYER JSON is a structured spec, design a new freeHtml and freeCss from its content. When the target format changes (Fit format), re-layout freeHtml and freeCss for the new frame size.',
		'- JSON response rule: escape HTML and CSS properly as JSON strings (use \n for line breaks inside freeHtml and freeCss).'
	].join('\n');
}
function buildSystemBrief(format) {
	var brief = FLYER_DIRECTOR_PROMPT
		.replace('{{TEMPLATES}}', templateGuideText())
		.replace('{{PALETTES}}', paletteGuideText())
		.replace('{{DESIGN_FONTS}}', designFontsText())
		.replace('{{DESIGN_BGS}}', designBgsText())
		.replace('{{DESIGN_DECORS}}', designDecorsText())
		.replace('{{BLOCKS}}', function () { return BLOCK_GUIDE.join('\n'); })
		.replace('{{BLOCK_RECIPES}}', function () { return blockLayoutRecipesText(); })
		.replace('{{BLOCK_LAYOUTS}}', function () { return blockLayoutsText(); });
	var extra = cleanText(readParamSafe('systemPromptExtra', ''), 4000);
	if (extra) brief += '\n\nADMIN HOUSE RULES (always follow these too):\n' + extra;
	if (DB.designMode === 'free') brief += '\n\n' + freeDesignBriefText(format);
	else brief += '\n\nDESIGN MODE: STRUCTURED JSON\nReturn the JSON flyer spec using the design dictionary, optional blocks or the template layout. Do NOT return freeHtml or freeCss in this mode.';
	return brief + '\n\n' + formatBriefFor(format);
}
function compactFlyerForAi(spec) {
	if (!spec) return null;
	var copy = {};
	Object.keys(spec).forEach(function (key) {
		if (key === 'summary' || key === 'suggestions') return;
		if (key === 'freeDesign' && DB.designMode !== 'free') return;
		if (DB.designMode === 'free' && (key === 'blocks' || key === 'design')) return;
		copy[key] = spec[key];
	});
	if (copy.image && copy.image.creditRequired === false) {
		copy.image = Object.assign({}, copy.image);
		delete copy.image.credit;
		delete copy.image.creditUrl;
	}
	if (copy.logo && copy.logo.key) {
		copy.logo = Object.assign({}, copy.logo);
		delete copy.logo.url;
	}
	return copy;
}
function recentConversationText() {
	var recent = CHAT.messages.slice(-12);
	if (!recent.length) return '(no earlier messages)';
	return recent.map(function (message) {
		return (message.role === 'user' ? 'User' : 'AI') + ': ' + truncate(String(message.text || '').replace(/\s+/g, ' '), 500);
	}).join('\n');
}
function recentDesignsBrief() {
	var entries = (DB.history || []).slice(0, 5);
	if (!entries.length) return '(no earlier designs in this session)';
	return entries.map(function (entry, index) {
		var flyer = entry.flyer || {};
		var bits = [];
		if (flyer.template) bits.push('template ' + flyer.template);
		if (flyer.palette) bits.push('palette ' + flyer.palette);
		if (flyer.freeDesign && flyer.freeDesign.html) bits.push('free HTML/CSS');
		else if (flyer.blocks && flyer.blocks.length) {
			if (flyer.layout && flyer.layout !== 'auto') bits.push('layout ' + flyer.layout);
			bits.push('blocks ' + flyer.blocks.map(function (block) { return block.type; }).join(', '));
		}
		return (index + 1) + '. "' + truncate(flyer.headline || '', 50) + '" - ' + bits.join(' - ');
	}).join('\n');
}
function buildAiPrompt(userText, promptOptions) {
	var format = formatById(DB.format);
	var parts = [];
	parts.push(buildSystemBrief(format));
	parts.push('');
	parts.push('=== BRAND PROFILE (configured by the admin - use when relevant) ===');
	parts.push(cleanText(readParamSafe('brandProfile', ''), 2500) || '(none configured)');
	parts.push('');
	var companyProfileBrief = buildCompanyProfileBrief();
	if (companyProfileBrief) {
		parts.push(companyProfileBrief);
		parts.push('');
	}
	var folderBrief = buildSharedMemoryBrief();
	if (folderBrief) {
		parts.push(folderBrief);
		parts.push('');
	}
	var referenceBrief = buildReferenceTemplateBrief();
	if (referenceBrief) {
		parts.push(referenceBrief);
		parts.push('');
	}
	var alternativeBrief = buildAlternativePromptBlock(promptOptions && promptOptions.alternative);
	if (alternativeBrief) {
		parts.push(alternativeBrief);
		parts.push('');
	}
	parts.push('=== STYLE AND COLOUR PREFERENCES ===');
	if (promptOptions && promptOptions.alternative) {
		parts.push('Alternative design mode: the toolbar style and colour locks are ignored for this request. Follow the ALTERNATIVE DESIGN REQUEST block and choose a visibly different design from the CURRENT FLYER.');
	} else if (DB.designMode === 'free') {
		parts.push('Free design mode is ON: the custom HTML/CSS (freeHtml + freeCss) defines the visual style; the template and blocks do not apply.');
	} else if (DB.styleChoice) {
		parts.push('The user chose the flyer style "' + DB.styleChoice + '" (' + templateById(DB.styleChoice).name + '). Set template to "' + DB.styleChoice + '" and do not change it. Use the template layout for this flyer (do not return blocks).');
	} else {
		parts.push('No style was chosen: pick the template or block layout that best fits the subject (follow the folder house style when a FOLDER MEMORY block gives one).');
	}
	if (DB.paletteChoice) {
		parts.push('The user chose the colour set "' + DB.paletteChoice + '" (' + paletteName(DB.paletteChoice) + '). Set palette to "' + DB.paletteChoice + '" and leave accent empty.' + (DB.designMode === 'free' ? ' Use the palette CSS variables for every colour.' : ''));
	} else if (DB.designMode === 'free') {
		parts.push('No colour set was chosen: pick the palette that best fits the subject and mood and use its CSS variables for every colour (follow the folder house style when one is set).');
	} else {
		parts.push('No colour set was chosen: pick the palette that best fits the subject and mood (follow the folder house style when one is set).');
	}
	parts.push('');
	if (_pendingImage && _pendingImage.url) {
		parts.push('=== ATTACHED IMAGE ===');
		var creditSentence = '';
		if (_pendingImage.creditRequired === false) {
			creditSentence = ' No attribution credit is required for this image' + (_pendingImage.license ? ' (' + _pendingImage.license + ')' : '') + ': omit image.credit, image.sourceUrl and image.creditRequired or set image.creditRequired to false, and never add a credit line.';
		} else if (_pendingImage.credit) {
			creditSentence = ' The image licence requires attribution. Set image.credit to exactly: ' + _pendingImage.credit + (_pendingImage.creditUrl ? ' and image.sourceUrl to ' + _pendingImage.creditUrl : '') + ', and set image.creditRequired to true.';
		}
		if (DB.designMode === 'free') {
			parts.push('The user attached an image for this flyer. Use it in freeHtml as <img src="' + _pendingImage.url + '" alt="..."> with real alt text, and also set image.url to exactly that URL. Keep the image unless the user says otherwise.' + creditSentence + (creditSentence && _pendingImage.creditRequired !== false ? ' The tool draws the credit line automatically; do not repeat it in freeHtml.' : ''));
		} else {
			parts.push('The user attached an image for this flyer. Set image.url to exactly: ' + _pendingImage.url + ' and write a short descriptive image.alt. Keep the image unless the user says otherwise. In a block layout use this URL in the image block.' + creditSentence);
		}
		parts.push('');
	}
	parts.push('=== CURRENT FLYER (JSON) - ' + (DB.flyer ? 'EDIT MODE: return the complete updated flyer' : 'none yet: this is the first build') + ' ===');
	parts.push(DB.flyer ? JSON.stringify(compactFlyerForAi(DB.flyer)) : 'null');
	parts.push('');
	parts.push('=== RECENT DESIGNS THIS SESSION (for variety when Auto chooses; do not repeat them) ===');
	parts.push(recentDesignsBrief());
	parts.push('');
	parts.push('=== RECENT CONVERSATION ===');
	parts.push(recentConversationText());
	parts.push('');
	parts.push('=== USER REQUEST ===');
	parts.push(userText);
	parts.push('');
	parts.push('Return ONLY the single JSON object described in the contract - no markdown, no code fences, no text before or after it.');
	return parts.join('\n');
}

/* ══ AI response parsing ══ */
function parseAiJson(raw) {
	if (!raw) return null;
	var text = String(raw).replace(/^\uFEFF/, '').trim();
	text = text.replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '').trim();
	var start = text.indexOf('{');
	var end = text.lastIndexOf('}');
	if (start === -1 || end === -1 || end <= start) return null;
	var candidate = text.slice(start, end + 1);
	var attempts = [candidate, candidate.replace(/,\s*([}\]])/g, '$1')];
	for (var i = 0; i < attempts.length; i++) {
		try {
			var parsed = JSON.parse(attempts[i]);
			if (parsed && typeof parsed === 'object') return parsed;
		} catch (e) {}
	}
	return null;
}
function interpretAiResponse(rawText, formatId) {
	var parsed = parseAiJson(rawText);
	if (!parsed) {
		return { action: 'chat', reply: cleanText(rawText, 2400) || 'The AI returned an empty response.', suggestions: [] };
	}
	var action = String(parsed.action || '').toLowerCase();
	if (action === 'clarify') {
		return {
			action: 'clarify',
			reply: cleanText(parsed.question || parsed.reply || 'Could you share a little more detail about the flyer?', 600) || 'Could you share a little more detail about the flyer?',
			suggestions: normalizeSuggestions(parsed.suggestions)
		};
	}
	if (action === 'chat' && !parsed.headline) {
		return {
			action: 'chat',
			reply: cleanText(parsed.reply || parsed.question || rawText, 2400) || 'OK.',
			suggestions: normalizeSuggestions(parsed.suggestions)
		};
	}
	var spec = normalizeFlyerSpec(parsed, formatId);
	if (spec) {
		return { action: 'build', spec: spec, suggestions: spec.suggestions, summary: spec.summary, remember: normalizeRememberedSharedInfo(parsed.remember) };
	}
	if (parsed.reply || parsed.question) {
		return { action: 'chat', reply: cleanText(parsed.reply || parsed.question, 2400), suggestions: normalizeSuggestions(parsed.suggestions) };
	}
	return { action: 'chat', reply: cleanText(rawText, 2400) || 'I could not turn that into a flyer update - try rephrasing the request.', suggestions: [] };
}

/* ══ Flyer HTML renderers: legacy, rich blocks and free HTML/CSS ══ */
function flyerFrameStyle(palette, format) {
	return 'width:' + format.w + 'px;height:' + format.h + 'px;--u:' + (format.w / 100).toFixed(3) + 'px;' +
		'--w:' + format.w + 'px;--h:' + format.h + 'px;' +
		'--accent:' + palette.accent + ';--on-accent:' + palette.onAccent + ';--soft:' + palette.soft + ';';
}
function decorSpansHtml() {
	return '<span class="fl-orb fl-orb-a"></span><span class="fl-orb fl-orb-b"></span><span class="fl-orb fl-orb-c"></span>';
}
function blockAlignClass(block) {
	return block && block.align ? ' balign-' + block.align : '';
}
function imageLicenseRequiresCreditText(rawLicense) {
	var license = cleanText(rawLicense, 120).toLowerCase();
	if (!license) return true;
	if (/(^|[^a-z])(cc0|pdm|public domain|no attribution|no rights reserved|pd)([^a-z]|$)/.test(license)) return false;
	return true;
}
function imageCreditIsRequired(image) {
	if (!image || typeof image !== 'object') return false;
	if (image.creditRequired === false) return false;
	if (image.creditRequired === true) return true;
	var credit = cleanText(image.credit, 180);
	if (!credit) return false;
	return imageLicenseRequiresCreditText(image.license || credit);
}
function photoCreditText(spec) {
	var image = spec && spec.image;
	if (!image || !image.credit || !imageCreditIsRequired(image)) return '';
	var credit = cleanText(image.credit, 180);
	if (!credit) return '';
	if (!/^photo\b/i.test(credit)) credit = 'Photo: ' + credit;
	return credit;
}
function flyerLogoSettings(spec) {
	var logo = spec && spec.logo;
	if (!logo || !logo.url) return null;
	return {
		url: logo.url,
		alt: cleanText(logo.alt, 100) || (_companyProfile && _companyProfile.name ? _companyProfile.name + ' logo' : 'Company logo'),
		placement: logo.placement === 'footer' ? 'footer' : 'header',
		size: pickEnum(logo.size, ['small', 'medium', 'large'], 'small'),
		align: pickEnum(logo.align, ['left', 'center', 'right'], 'left')
	};
}
function flyerLogoClassNames(settings) {
	return 'fl-logo-' + settings.placement + ' fl-logo-size-' + settings.size + ' fl-logo-align-' + settings.align;
}
function flyerLogoRowHtml(spec, wantedPlacement) {
	var settings = flyerLogoSettings(spec);
	if (!settings || settings.placement !== wantedPlacement) return '';
	return '<div class="fl-logo-row ' + flyerLogoClassNames(settings) + '"><img class="fl-logo" src="' + escAttr(settings.url) + '" alt="' + escAttr(settings.alt) + '" /></div>';
}
function freeLogoHtml(spec) {
	var settings = flyerLogoSettings(spec);
	if (!settings) return '';
	return '<span class="fl-free-logo ' + flyerLogoClassNames(settings) + '"><img class="fl-logo" src="' + escAttr(settings.url) + '" alt="' + escAttr(settings.alt) + '" /></span>';
}
function renderBlockHero(block) {
	var html = '<div class="flb flb-hero bstyle-' + block.style + blockAlignClass(block) + '">';
	if (block.kicker || block.badge) {
		html += '<div class="flb-headrow">';
		if (block.kicker) html += '<span class="flb-kicker">' + esc(block.kicker) + '</span>';
		if (block.badge) html += '<span class="flb-badge">' + esc(block.badge) + '</span>';
		html += '</div>';
	}
	html += '<h1 class="flb-headline">' + highlightHeadlineHtml(block.headline, block.highlight) + '</h1>';
	if (block.subheadline) html += '<p class="flb-sub">' + linkifyText(block.subheadline) + '</p>';
	html += '</div>';
	return html;
}
function renderBlockImage(block, spec) {
	var url = block.url || (spec.image && spec.image.url) || '';
	if (!url) return '';
	var alt = block.alt || (spec.image && spec.image.alt) || spec.headline || '';
	return '<figure class="flb flb-image bstyle-' + block.style + ' bsize-' + block.size + '">' +
		'<img src="' + escAttr(url) + '" alt="' + escAttr(alt) + '" />' +
		(block.caption ? '<figcaption>' + esc(block.caption) + '</figcaption>' : '') +
		'</figure>';
}
function renderBlockPoints(block) {
	return '<ul class="flb flb-points bstyle-' + block.style + '">' +
		block.items.map(function (item) { return '<li>' + linkifyText(item) + '</li>'; }).join('') +
		'</ul>';
}
function renderBlockList(block) {
	var html = '<div class="flb flb-list bstyle-' + block.style + '">';
	if (block.title) html += '<div class="flb-section-title">' + esc(block.title) + '</div>';
	html += '<ul class="flb-list-items">' + block.items.map(function (item) {
		return '<li><span class="flb-list-main">' + linkifyText(item.text) + '</span>' +
			(item.note ? '<span class="flb-list-note">' + linkifyText(item.note) + '</span>' : '') + '</li>';
	}).join('') + '</ul></div>';
	return html;
}
function renderBlockTable(block) {
	var html = '<div class="flb flb-table-wrap bstyle-' + block.style + '">';
	if (block.title) html += '<div class="flb-section-title">' + esc(block.title) + '</div>';
	html += '<table class="flb-table"><thead><tr>';
	block.columns.forEach(function (column) { html += '<th scope="col">' + esc(column) + '</th>'; });
	html += '</tr></thead><tbody>';
	block.rows.forEach(function (row) {
		html += '<tr>' + row.map(function (cell) { return '<td>' + linkifyText(cell) + '</td>'; }).join('') + '</tr>';
	});
	html += '</tbody></table></div>';
	return html;
}
function renderBlockTimetable(block) {
	var html = '<div class="flb flb-timetable bstyle-' + block.style + '">';
	if (block.title) html += '<div class="flb-section-title">' + esc(block.title) + '</div>';
	html += '<table class="flb-tt"><thead><tr><th class="flb-tt-corner" scope="col">' + esc(block.cornerLabel || '') + '</th>';
	block.columns.forEach(function (column) { html += '<th scope="col">' + esc(column) + '</th>'; });
	html += '</tr></thead><tbody>';
	block.slots.forEach(function (slot) {
		html += '<tr><th class="flb-tt-time" scope="row">' + esc(slot.time || '') + '</th>' +
			slot.cells.map(function (cell) { return '<td>' + (cell ? linkifyText(cell) : '<span class="flb-tt-empty">&ndash;</span>') + '</td>'; }).join('') + '</tr>';
	});
	html += '</tbody></table></div>';
	return html;
}
function renderBlockFacts(block) {
	return '<div class="flb flb-facts bstyle-' + block.style + '">' +
		block.items.map(function (item) {
			return '<div class="flb-fact"><span class="flb-fact-l">' + esc(item.label) + '</span><span class="flb-fact-v">' + linkifyText(item.value) + '</span></div>';
		}).join('') + '</div>';
}
function renderBlockOffer(block) {
	var html = '<div class="flb flb-offer bstyle-' + block.style + blockAlignClass(block) + '">';
	if (block.label) html += '<span class="flb-offer-l">' + esc(block.label) + '</span>';
	if (block.value) html += '<span class="flb-offer-v">' + esc(block.value) + '</span>';
	if (block.note) html += '<span class="flb-offer-n">' + esc(block.note) + '</span>';
	html += '</div>';
	return html;
}
function renderBlockCta(block) {
	var inner = '<span class="flb-cta-text">' +
		(block.label ? '<span class="flb-cta-label">' + esc(block.label) + '</span>' : '') +
		(block.detail ? '<span class="flb-cta-detail">' + esc(block.detail) + '</span>' : '') +
		'</span><span class="flb-cta-arrow" aria-hidden="true">&#8594;</span>';
	var classes = 'flb flb-cta bstyle-' + block.style + blockAlignClass(block);
	if (block.url) {
		return '<a class="' + classes + '" href="' + escAttr(block.url) + '" target="_blank" rel="noopener">' + inner + '</a>';
	}
	return '<div class="' + classes + '">' + inner + '</div>';
}
function renderBlockContact(block) {
	return '<div class="flb flb-contact bstyle-' + block.style + blockAlignClass(block) + '">' +
		block.items.map(function (item) {
			return '<span class="flb-contact-item"><span class="flb-contact-l">' + esc(item.label) + '</span>' +
				'<span class="flb-contact-v">' + linkifyText(item.value) + '</span></span>';
		}).join('') + '</div>';
}
function renderBlockSchedule(block) {
	var html = '<div class="flb flb-schedule bstyle-' + block.style + '">';
	if (block.title) html += '<div class="flb-section-title">' + esc(block.title) + '</div>';
	block.items.forEach(function (item) {
		html += '<div class="flb-schedule-row">' +
			(item.time ? '<span class="flb-schedule-time">' + esc(item.time) + '</span>' : '<span class="flb-schedule-time"></span>') +
			'<span class="flb-schedule-label">' + esc(item.label) +
			(item.note ? '<span class="flb-schedule-note">' + esc(item.note) + '</span>' : '') +
			'</span></div>';
	});
	html += '</div>';
	return html;
}
function renderBlockMenu(block) {
	var html = '<div class="flb flb-menu bstyle-' + block.style + '">';
	if (block.title) html += '<div class="flb-section-title">' + esc(block.title) + '</div>';
	block.items.forEach(function (item) {
		html += '<div class="flb-menu-row">' +
			'<div class="flb-menu-top"><span class="flb-menu-name">' + esc(item.name) + '</span>' +
			(item.price ? '<span class="flb-menu-price">' + esc(item.price) + '</span>' : '') + '</div>' +
			(item.detail ? '<span class="flb-menu-detail">' + esc(item.detail) + '</span>' : '') +
			'</div>';
	});
	html += '</div>';
	return html;
}
function renderBlockQuote(block) {
	return '<blockquote class="flb flb-quote bstyle-' + block.style + '">' +
		'<div class="flb-quote-text">' + esc(block.text) + '</div>' +
		(block.by ? '<span class="flb-quote-by">' + esc(block.by) + '</span>' : '') +
		'</blockquote>';
}
function renderBlockDivider(block) {
	return '<div class="flb flb-divider bstyle-' + block.style + '"></div>';
}
function renderBlockFooter(block) {
	return '<div class="flb flb-footer bstyle-' + block.style + '">' + linkifyText(block.text) + '</div>';
}
function renderBlockHtml(block, spec) {
	if (!block) return '';
	if (block.type === 'hero') return renderBlockHero(block);
	if (block.type === 'image') return renderBlockImage(block, spec);
	if (block.type === 'points') return renderBlockPoints(block);
	if (block.type === 'list') return renderBlockList(block);
	if (block.type === 'table') return renderBlockTable(block);
	if (block.type === 'timetable') return renderBlockTimetable(block);
	if (block.type === 'facts') return renderBlockFacts(block);
	if (block.type === 'offer') return renderBlockOffer(block);
	if (block.type === 'cta') return renderBlockCta(block);
	if (block.type === 'contact') return renderBlockContact(block);
	if (block.type === 'schedule') return renderBlockSchedule(block);
	if (block.type === 'menu') return renderBlockMenu(block);
	if (block.type === 'quote') return renderBlockQuote(block);
	if (block.type === 'divider') return renderBlockDivider(block);
	if (block.type === 'footer') return renderBlockFooter(block);
	return '';
}
function overrideTextColorCss(textColor) {
	if (textColor === 'accent') return 'var(--accent)';
	if (textColor === 'muted') return 'var(--muted)';
	if (textColor === 'ink') return 'var(--ink)';
	var hex = normalizeHex(textColor || '');
	return hex || '';
}
function blockOverrideFor(spec, targetId) {
	var info = targetInfoById(spec, targetId);
	if (!info) return null;
	return normalizeElementOverride(info, spec && spec.overrides ? spec.overrides[targetId] : null);
}
function decorateSelectableHtml(html, targetId, override) {
	if (!html) return '';
	var extraClasses = [];
	var styleBits = [];
	if (override) {
		var textColorCss = override.textColor ? overrideTextColorCss(override.textColor) : '';
		if (textColorCss) { extraClasses.push('fl-ov-color'); styleBits.push('--fl-ov-text:' + textColorCss); }
		if (override.sizeStep === 'small' || override.sizeStep === 'large') extraClasses.push('fl-ov-size-' + override.sizeStep);
		if (override.align) extraClasses.push('fl-ov-align-' + override.align);
	}
	var match = html.match(/^<([a-zA-Z0-9]+)([^>]*)>/);
	if (!match) return html;
	var openTag = match[0];
	if (extraClasses.length) {
		if (openTag.indexOf('class="') > -1) openTag = openTag.replace('class="', 'class="' + extraClasses.join(' ') + ' ');
		else openTag = openTag.replace(/>$/, ' class="' + extraClasses.join(' ') + '">');
	}
	var attrs = ' data-fl-target="' + escAttr(targetId) + '"';
	if (styleBits.length) attrs += ' style="' + escAttr(styleBits.join(';')) + '"';
	openTag = openTag.replace(/>$/, attrs + '>');
	return openTag + html.slice(match[0].length);
}
function renderBlocksFlyerHtml(spec, format) {
	var palette = effectivePalette(spec);
	var shape = shapeOfFormat(format);
	var design = normalizeDesign(spec.design);
	var classes = ['fl-flyer', 'fl-blocks', 'tpl-free', 'layout-' + (spec.layout || 'auto'), 'pal-' + spec.palette, 'shape-' + shape, 'kind-' + format.kind];
	classes = classes.concat(designClassList(design));
	classes.push((spec.image && spec.image.url) ? 'has-img' : 'no-img');
	var blocksHtml = '';
	var blockOccurrences = {};
	(spec.blocks || []).forEach(function (block) {
		if (!block) return;
		var occurrence = blockOccurrences[block.type] || 0;
		blockOccurrences[block.type] = occurrence + 1;
		var targetId = 'block:' + block.type + ':' + occurrence;
		var override = blockOverrideFor(spec, targetId);
		var renderBlock = block;
		if (override) {
			renderBlock = Object.assign({}, block);
			if (override.blockStyle) renderBlock.style = override.blockStyle;
			if (override.align) renderBlock.align = override.align;
		}
		blocksHtml += decorateSelectableHtml(renderBlockHtml(renderBlock, spec), targetId, override);
	});
	if (!blocksHtml) return renderLegacyFlyerHtml(spec, format);
	var creditText = photoCreditText(spec);
	var logoHeaderHtml = flyerLogoRowHtml(spec, 'header');
	var logoFooterHtml = flyerLogoRowHtml(spec, 'footer');
	var innerBlocksHtml = logoHeaderHtml + blocksHtml + logoFooterHtml;
	if (creditText) innerBlocksHtml += '<div class="flb flb-credit-line fl-credit-line">' + esc(creditText) + '</div>';
	var html = '<div class="' + classes.join(' ') + '" style="' + flyerFrameStyle(palette, format) + '">';
	html += '<div class="fl-canvas">' + decorSpansHtml();
	html += '<div class="fl-inner fl-blocks">' + innerBlocksHtml + '</div>';
	html += '</div></div>';
	return html;
}
function renderFreeFlyerHtml(spec, format) {
	var freeDesign = spec.freeDesign || {};
	var cleanHtml = sanitizeFreeHtml(freeDesign.html || '');
	if (!cleanHtml) return renderLegacyFlyerHtml(spec, format);
	var scopedCss = scopeFreeCss(sanitizeFreeCss(freeDesign.css || ''));
	var palette = effectivePalette(spec);
	var shape = shapeOfFormat(format);
	var classes = ['fl-flyer', 'fl-free-flyer', 'tpl-free', 'pal-' + spec.palette, 'shape-' + shape, 'kind-' + format.kind];
	var html = '<div class="' + classes.join(' ') + '" style="' + flyerFrameStyle(palette, format) + '">';
	if (scopedCss) html += '<style>' + scopedCss.replace(/</g, '\\3c ') + '</style>';
	html += '<div class="fl-free-root">' + cleanHtml + '</div>';
	var freeLogo = freeLogoHtml(spec);
	if (freeLogo) html += freeLogo;
	var freeCreditText = photoCreditText(spec);
	if (freeCreditText) html += '<span class="fl-free-credit">' + esc(freeCreditText) + '</span>';
	html += '</div>';
	return html;
}
function renderFlyerHtml(spec, format) {
	if (spec && spec.freeDesign && spec.freeDesign.html) return renderFreeFlyerHtml(spec, format);
	if (spec && spec.blocks && spec.blocks.length) return renderBlocksFlyerHtml(spec, format);
	return renderLegacyFlyerHtml(spec, format);
}
function legacySelectableState(spec, targetId) {
	var info = targetId ? targetInfoById(spec, targetId) : null;
	if (!info) return { classes: '', style: '', override: null };
	var override = normalizeElementOverride(info, spec && spec.overrides ? spec.overrides[targetId] : null);
	var classes = [];
	var styleBits = [];
	if (override) {
		var textColorCss = override.textColor ? overrideTextColorCss(override.textColor) : '';
		if (textColorCss) { classes.push('fl-ov-color'); styleBits.push('--fl-ov-text:' + textColorCss); }
		if (override.sizeStep === 'small' || override.sizeStep === 'large') classes.push('fl-ov-size-' + override.sizeStep);
		if (override.align) classes.push('fl-ov-align-' + override.align);
	}
	return { classes: classes.join(' '), style: styleBits.join(';'), override: override };
}
function legacyOpenTag(tagName, baseClass, spec, targetId, extraAttrs) {
	var state = targetId ? legacySelectableState(spec, targetId) : { classes: '', style: '' };
	var html = '<' + tagName + ' class="' + baseClass + (state.classes ? ' ' + state.classes : '') + '"';
	if (targetId) html += ' data-fl-target="' + escAttr(targetId) + '"';
	if (state.style) html += ' style="' + escAttr(state.style) + '"';
	if (extraAttrs) html += ' ' + extraAttrs;
	return html + '>';
}
function renderLegacyFlyerHtml(spec, format) {
	var palette = effectivePalette(spec);
	var shape = shapeOfFormat(format);
	var design = normalizeDesign(spec.design);
	var classes = ['fl-flyer', 'tpl-' + spec.template, 'pal-' + spec.palette, 'shape-' + shape, 'kind-' + format.kind];
	classes = classes.concat(designClassList(design));
	classes.push((spec.image && spec.image.url) ? 'has-img' : 'no-img');
	var hasKickerOrBadge = !!(spec.kicker || spec.badge);
	var needsHeadBand = (spec.template === 'split' || spec.template === 'notice');
	if (!hasKickerOrBadge && !needsHeadBand) classes.push('no-head');
	var style = 'width:' + format.w + 'px;height:' + format.h + 'px;--u:' + (format.w / 100).toFixed(3) + 'px;' +
		'--accent:' + palette.accent + ';--on-accent:' + palette.onAccent + ';--soft:' + palette.soft + ';';
	var html = '<div class="' + classes.join(' ') + '" style="' + style + '">';
	html += '<div class="fl-canvas">';
	html += decorSpansHtml();
	html += '<div class="fl-inner">';
	var legacyLogoHeaderHtml = flyerLogoRowHtml(spec, 'header');
	if (legacyLogoHeaderHtml) html += legacyLogoHeaderHtml;
	if (hasKickerOrBadge || needsHeadBand) {
		html += '<div class="fl-head">';
		html += spec.kicker ? (legacyOpenTag('span', 'fl-kicker', spec, 'legacy:kicker') + esc(spec.kicker) + '</span>') : '<span class="fl-kicker"></span>';
		if (spec.badge) html += legacyOpenTag('span', 'fl-badge', spec, 'legacy:badge') + esc(spec.badge) + '</span>';
		html += '</div>';
	}
	html += '<div class="fl-hero">' + legacyOpenTag('h1', 'fl-headline', spec, 'legacy:headline') + highlightHeadlineHtml(spec.headline, spec.highlight) + '</h1>';
	if (spec.subheadline) html += legacyOpenTag('p', 'fl-sub', spec, 'legacy:subheadline') + linkifyText(spec.subheadline) + '</p>';
	html += '</div>';
	if (spec.image && spec.image.url) {
		html += legacyOpenTag('figure', 'fl-figure', spec, 'legacy:image') + '<img src="' + escAttr(spec.image.url) + '" alt="' + escAttr(spec.image.alt || spec.headline) + '" /></figure>';
	}
	if ((spec.points && spec.points.length) || (spec.facts && spec.facts.length)) {
		html += '<div class="fl-mid">';
		if (spec.points && spec.points.length) {
			html += legacyOpenTag('ul', 'fl-points', spec, 'legacy:points') + spec.points.map(function (point) {
				return '<li>' + linkifyText(point) + '</li>';
			}).join('') + '</ul>';
		}
		if (spec.facts && spec.facts.length) {
			html += legacyOpenTag('div', 'fl-facts', spec, 'legacy:facts') + spec.facts.map(function (fact) {
				return '<div class="fl-fact"><span class="fl-fact-l">' + esc(fact.label) + '</span><span class="fl-fact-v">' + linkifyText(fact.value) + '</span></div>';
			}).join('') + '</div>';
		}
		html += '</div>';
	}
	if (spec.offer && (spec.offer.value || spec.offer.label)) {
		html += legacyOpenTag('div', 'fl-offer', spec, 'legacy:offer');
		if (spec.offer.label) html += '<span class="fl-offer-label">' + esc(spec.offer.label) + '</span>';
		if (spec.offer.value) html += '<span class="fl-offer-value">' + esc(spec.offer.value) + '</span>';
		if (spec.offer.note) html += '<span class="fl-offer-note">' + esc(spec.offer.note) + '</span>';
		html += '</div>';
	}
	var hasCta = !!(spec.cta && (spec.cta.label || spec.cta.detail));
	var hasLinks = !!(spec.links && spec.links.length);
	var hasContact = !!(spec.contact && spec.contact.length);
	if (hasCta || hasLinks || hasContact) {
		html += '<div class="fl-bottom">';
		if (hasCta) {
			var ctaInner = '<span class="fl-cta-text">' +
				(spec.cta.label ? '<span class="fl-cta-label">' + esc(spec.cta.label) + '</span>' : '') +
				(spec.cta.detail ? '<span class="fl-cta-detail">' + esc(spec.cta.detail) + '</span>' : '') +
				'</span><span class="fl-cta-arrow" aria-hidden="true">→</span>';
			if (spec.cta.url) {
				html += legacyOpenTag('a', 'fl-cta', spec, 'legacy:cta', 'href="' + escAttr(spec.cta.url) + '" target="_blank" rel="noopener"') + ctaInner + '</a>';
			} else {
				html += legacyOpenTag('div', 'fl-cta', spec, 'legacy:cta') + ctaInner + '</div>';
			}
		}
		if (hasLinks) {
			html += legacyOpenTag('div', 'fl-links', spec, 'legacy:links') + spec.links.map(function (link) {
				return '<a class="fl-link" href="' + escAttr(link.url) + '" target="_blank" rel="noopener">' +
					'<span class="fl-link-label">' + esc(link.label) + '</span>' +
					'<span class="fl-link-url">' + esc(shortUrl(link.url)) + '</span></a>';
			}).join('') + '</div>';
		}
		if (hasContact) {
			html += legacyOpenTag('div', 'fl-contact', spec, 'legacy:contact') + spec.contact.map(function (row) {
				return '<span class="fl-contact-item"><span class="fl-contact-l">' + esc(row.label) + '</span>' +
					'<span class="fl-contact-v">' + linkifyText(row.value) + '</span></span>';
			}).join('') + '</div>';
		}
		html += '</div>';
	}
	var legacyCreditText = photoCreditText(spec);
	var legacyLogoFooterHtml = flyerLogoRowHtml(spec, 'footer');
	if (spec.footer) {
		html += legacyOpenTag('div', 'fl-footer', spec, 'legacy:footer') + linkifyText(spec.footer) + '</div>';
	}
	if (legacyLogoFooterHtml) html += legacyLogoFooterHtml;
	if (legacyCreditText) html += '<div class="fl-credit-line">' + esc(legacyCreditText) + '</div>';
	html += '</div></div></div>';
	return html;
}

/* ══ Export (print-ready HTML, PDF, PNG, clipboard) ══ */
function buildExportCss(format) {
	var css = '* { box-sizing: border-box; }';
	css += ' * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }';
	css += ' html, body { margin: 0; padding: 0; }';
	css += ' .fl-export-frame { overflow: hidden; background: #ffffff; }';
	css += ' .fl-export-frame .fl-flyer { width: 100% !important; height: 100% !important; }';
	if (format.kind === 'print') {
		css += ' @page { size: ' + format.pageSize + '; margin: 0; }';
		css += ' .fl-export-frame { width: ' + format.pw + 'mm; height: ' + format.ph + 'mm; }';
		css += ' @media screen { body { background: #e2e8f0; padding: 24px 12px; } .fl-export-frame { margin: 0 auto; box-shadow: 0 12px 40px rgba(15,23,42,.25); } }';
	} else {
		css += ' @page { size: ' + format.w + 'px ' + format.h + 'px; margin: 0; }';
		css += ' html, body { width: ' + format.w + 'px; height: ' + format.h + 'px; overflow: hidden; }';
		css += ' .fl-export-frame { width: ' + format.w + 'px; height: ' + format.h + 'px; }';
		css += ' @media screen { html, body { width: auto; height: auto; min-height: 100vh; overflow: auto; background: #0f172a; } body { padding: 24px 12px; display: flex; flex-direction: column; align-items: center; gap: 14px; } .fl-export-frame { flex: 0 0 auto; box-shadow: 0 20px 60px rgba(0,0,0,.45); } }';
	}
	css += ' @media print { .fl-print-hint { display: none !important; } body { background: #ffffff !important; padding: 0 !important; display: block !important; } .fl-export-frame { margin: 0 !important; box-shadow: none !important; page-break-after: auto; break-after: auto; } }';
	return css;
}
function buildExportHtml(spec, format, imageOverrideUrl) {
	var exportSpec = spec;
	if (imageOverrideUrl && spec.image && spec.image.url) {
		exportSpec = JSON.parse(JSON.stringify(spec));
		exportSpec.image.url = imageOverrideUrl;
	}
	var flyerHtml = renderFlyerHtml(exportSpec, format);
	var title = esc(spec.headline || 'Flyer');
	var hint = '<div class="fl-print-hint" style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.4;color:#334155;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:8px 14px;margin:0 12px 14px;text-align:center;">Print this page and choose "Save as PDF" - Margins: None, Background graphics: On. Links stay clickable in the PDF.</div>';
	return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title + '</title><style>' + FLYER_CSS + buildExportCss(format) + '</style></head><body>' + hint + '<div class="fl-export-frame">' + flyerHtml + '</div></body></html>';
}
function fileBaseName(spec, format) {
	var slug = slugify(spec && spec.headline ? spec.headline : 'flyer') || 'flyer';
	return 'flyer-' + slug + '-' + format.id;
}
function downloadBlob(filename, blob) {
	try {
		var url = URL.createObjectURL(blob);
		var anchor = document.createElement('a');
		anchor.href = url;
		anchor.download = filename;
		anchor.style.display = 'none';
		document.body.appendChild(anchor);
		anchor.click();
		setTimeout(function () {
			try {
				if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
				URL.revokeObjectURL(url);
			} catch (e) {}
		}, 1200);
		return true;
	} catch (e) { return false; }
}
function downloadTextFile(filename, text, mime) {
	try { return downloadBlob(filename, new Blob([text], { type: mime || 'text/plain;charset=utf-8' })); }
	catch (e) { return false; }
}
function downloadDataUrl(filename, dataUrl) {
	try {
		var anchor = document.createElement('a');
		anchor.href = dataUrl;
		anchor.download = filename;
		anchor.style.display = 'none';
		document.body.appendChild(anchor);
		anchor.click();
		setTimeout(function () { try { if (anchor.parentNode) anchor.parentNode.removeChild(anchor); } catch (e) {} }, 1200);
		return true;
	} catch (e) { return false; }
}
function copyText(text, successMessage) {
	function finish(ok) {
		if (ok) { showToast(successMessage || 'Copied', 'success'); return; }
		openCopyFallback(text);
	}
	try {
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text).then(function () { finish(true); }, function () { legacyCopy(text, finish); });
			return;
		}
	} catch (e) {}
	legacyCopy(text, finish);
}
function legacyCopy(text, finish) {
	try {
		var area = document.createElement('textarea');
		area.value = text;
		area.setAttribute('readonly', 'readonly');
		area.style.position = 'fixed';
		area.style.left = '-9999px';
		area.style.top = '0';
		document.body.appendChild(area);
		area.focus();
		area.select();
		var ok = false;
		try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
		document.body.removeChild(area);
		finish(ok);
	} catch (e) { finish(false); }
}
function resolveImageDataUrl(url, callback) {
	if (!url) { callback(''); return; }
	if (/^data:image\//i.test(url)) { callback(url); return; }
	if (_imageDataCache[url]) { callback(_imageDataCache[url]); return; }
	if (typeof tool.requestFileBinary !== 'function' || !/^https?:\/\//i.test(url)) { callback(''); return; }
	try {
		tool.requestFileBinary({ url: url, maxBytes: EXPORT_IMAGE_MAX_BYTES }, function (err, result) {
			if (err || !result || !result.bytes) { callback(''); return; }
			try {
				var bytes = new Uint8Array(result.bytes);
				var mime = String(result.contentType || 'image/jpeg');
				if (!/^image\//i.test(mime)) mime = 'image/jpeg';
				var dataUrl = bytesToDataUrl(bytes, mime);
				_imageDataCache[url] = dataUrl;
				callback(dataUrl);
			} catch (e) { callback(''); }
		});
	} catch (e) { callback(''); }
}
function bytesToDataUrl(bytes, mime) {
	var binary = '';
	var chunkSize = 0x8000;
	for (var i = 0; i < bytes.length; i += chunkSize) {
		binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
	}
	return 'data:' + (mime || 'image/jpeg') + ';base64,' + btoa(binary);
}
var SVG_XML_VOID_TAGS = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, param: 1, source: 1, track: 1, wbr: 1 };
var SVG_XML_ATTR_NAMES = {
	viewbox: 'viewBox', preserveaspectratio: 'preserveAspectRatio',
	gradientunits: 'gradientUnits', gradienttransform: 'gradientTransform',
	patternunits: 'patternUnits', patterncontentunits: 'patternContentUnits', patterntransform: 'patternTransform',
	clippathunits: 'clipPathUnits', maskunits: 'maskUnits', maskcontentunits: 'maskContentUnits',
	textlength: 'textLength', lengthadjust: 'lengthAdjust', startoffset: 'startOffset',
	markerwidth: 'markerWidth', markerheight: 'markerHeight', markerunits: 'markerUnits', refx: 'refX', refy: 'refY',
	spreadmethod: 'spreadMethod', stddeviation: 'stdDeviation', basefrequency: 'baseFrequency',
	numoctaves: 'numOctaves', stitchtiles: 'stitchTiles', xchannelselector: 'xChannelSelector', ychannelselector: 'yChannelSelector'
};
function xmlSafeText(value) {
	return String(value === undefined || value === null ? '' : value)
		.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
		.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function xmlSafeAttr(value) {
	return xmlSafeText(value).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
/* Serialize a parsed flyer DOM as well-formed XML/XHTML for SVG foreignObject:
   void tags self-close, named HTML entities are decoded by the parser and
   re-escaped as valid XML, and SVG children get their namespace. */
function serializeDomNodeToXml(node) {
	if (!node) return '';
	if (node.nodeType === 3) return xmlSafeText(node.nodeValue || '');
	if (node.nodeType !== 1) return '';
	var tagName = String((node.localName || node.tagName) || '').toLowerCase();
	if (!tagName || tagName === 'script') return '';
	var isSvgElement = node.namespaceURI === 'http://www.w3.org/2000/svg';
	var serializedTag = isSvgElement ? String(node.localName || tagName) : tagName;
	var out = '<' + serializedTag;
	var attrs = node.attributes || [];
	var sawXmlns = false;
	for (var i = 0; i < attrs.length; i++) {
		var attr = attrs[i];
		var attrName = String(attr.name || '');
		if (!attrName || /^on/i.test(attrName)) continue;
		var lowerAttr = attrName.toLowerCase();
		if (!isSvgElement) attrName = lowerAttr;
		else if (SVG_XML_ATTR_NAMES[lowerAttr]) attrName = SVG_XML_ATTR_NAMES[lowerAttr];
		if (attrName === 'xmlns') sawXmlns = true;
		out += ' ' + attrName + '="' + xmlSafeAttr(attr.value || '') + '"';
	}
	if (isSvgElement && tagName === 'svg' && !sawXmlns) out += ' xmlns="http://www.w3.org/2000/svg"';
	if (!isSvgElement && SVG_XML_VOID_TAGS[tagName]) return out + ' />';
	out += '>';
	var children = node.childNodes || [];
	for (var j = 0; j < children.length; j++) out += serializeDomNodeToXml(children[j]);
	out += '</' + serializedTag + '>';
	return out;
}
function removeUnembeddedImages(images, warnings, src) {
	images.forEach(function (img) {
		if (img.parentNode) img.parentNode.removeChild(img);
	});
	if (src && warnings.indexOf(src) === -1) warnings.push(src);
}
/* Parse the rendered flyer as HTML, inline every raster <img> through the CMS
   relay (or drop it if it cannot be fetched), then serialize it as XHTML. */
function prepareFlyerSvgMarkup(flyerHtml, callback) {
	var parsed = null;
	try { parsed = new DOMParser().parseFromString('<div id="fl-png-root">' + String(flyerHtml || '') + '</div>', 'text/html'); } catch (e) { parsed = null; }
	var root = parsed ? parsed.getElementById('fl-png-root') : null;
	if (!root) { callback('the flyer markup could not be prepared'); return; }
	var images = Array.prototype.slice.call(root.querySelectorAll('img[src]'));
	var bySource = {};
	var sources = [];
	images.forEach(function (img) {
		var src = String(img.getAttribute('src') || '').trim();
		if (!src || /^data:/i.test(src)) return;
		if (!bySource[src]) { bySource[src] = { src: src, images: [] }; sources.push(bySource[src]); }
		bySource[src].images.push(img);
	});
	var warnings = [];
	var index = 0;
	function finish() {
		var markup = '';
		var children = root.childNodes || [];
		for (var i = 0; i < children.length; i++) markup += serializeDomNodeToXml(children[i]);
		callback(null, { markup: markup, warnings: warnings });
	}
	function nextImage() {
		if (index >= sources.length) { finish(); return; }
		var entry = sources[index++];
		if (/^blob:/i.test(entry.src)) {
			removeUnembeddedImages(entry.images, warnings, entry.src);
			nextImage();
			return;
		}
		resolveImageDataUrl(entry.src, function (dataUrl) {
			if (dataUrl) entry.images.forEach(function (img) { img.setAttribute('src', dataUrl); });
			else removeUnembeddedImages(entry.images, warnings, entry.src);
			nextImage();
		});
	}
	nextImage();
}
function buildFlyerSvgForPng(spec, format, callback) {
	var flyerHtml = '';
	try { flyerHtml = renderFlyerHtml(spec, format); } catch (e) { callback('the flyer could not be rendered'); return; }
	prepareFlyerSvgMarkup(flyerHtml, function (err, prepared) {
		if (err || !prepared) { callback(err || 'the flyer could not be prepared'); return; }
		var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + format.w + '" height="' + format.h + '" viewBox="0 0 ' + format.w + ' ' + format.h + '">' +
			'<foreignObject x="0" y="0" width="' + format.w + '" height="' + format.h + '">' +
			'<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + format.w + 'px;height:' + format.h + 'px;margin:0;padding:0;">' +
			'<style>' + xmlSafeText(FLYER_CSS) + '</style>' +
			prepared.markup +
			'</div></foreignObject></svg>';
		callback(null, { svg: svg, warnings: prepared.warnings });
	});
}
function rasterizeSvgToPng(svg, width, height, callback) {
	var sources = ['data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)];
	if (typeof Blob !== 'undefined' && window.URL && typeof URL.createObjectURL === 'function') sources.push('blob');
	var sourceIndex = 0;
	function drawLoadedImage(image) {
		try {
			var canvas = document.createElement('canvas');
			canvas.width = width;
			canvas.height = height;
			var context = canvas.getContext('2d');
			context.drawImage(image, 0, 0, width, height);
			callback(null, canvas.toDataURL('image/png'));
		} catch (e) {
			callback('a cross-origin photo blocks the canvas - use Export PDF or the HTML file');
		}
	}
	function tryNextSource() {
		if (sourceIndex >= sources.length) { callback('the browser could not rasterize the flyer'); return; }
		var source = sources[sourceIndex++];
		var blobUrl = '';
		if (source === 'blob') {
			try {
				blobUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
				source = blobUrl;
			} catch (e) { tryNextSource(); return; }
		}
		var image = new Image();
		var finished = false;
		function revokeBlob() {
			if (blobUrl) { try { URL.revokeObjectURL(blobUrl); } catch (e) {} }
		}
		image.onload = function () {
			if (finished) return;
			finished = true;
			try { drawLoadedImage(image); } finally { revokeBlob(); }
		};
		image.onerror = function () {
			if (finished) return;
			finished = true;
			revokeBlob();
			tryNextSource();
		};
		try { image.src = source; } catch (e) { revokeBlob(); tryNextSource(); }
	}
	tryNextSource();
}
function exportPdf() {
	if (!DB.flyer) { notify('Build a flyer first - describe it in the chat.', 'warning'); return; }
	var format = formatById(DB.format);
	var html = buildExportHtml(DB.flyer, format);
	var filename = fileBaseName(DB.flyer, format);
	if (typeof tool.requestExportPdf !== 'function') { downloadHtmlFallback(html, filename); return; }
	setExportBusy(true);
	tool.requestExportPdf({ html: html, filename: filename, landscape: format.w > format.h }, function (err, file) {
		setExportBusy(false);
		if (err || !file || !file.url) {
			notify('PDF export failed' + (err ? ': ' + err : '') + ' - downloading the HTML file instead.', 'warning');
			downloadHtmlFallback(html, filename);
			return;
		}
		notify('Print-ready file opened - choose Print, then Save as PDF.', 'success');
		try { tool.openUrl(file.url); } catch (e) {}
	});
}
function downloadHtmlFallback(html, filename) {
	var ok = downloadTextFile(filename + '.html', html, 'text/html;charset=utf-8');
	notify(ok ? 'HTML flyer saved - open it and print to PDF.' : 'Download was blocked - use Copy HTML instead.', ok ? 'success' : 'warning');
}
function downloadHtmlFile() {
	if (!DB.flyer) { notify('Build a flyer first - describe it in the chat.', 'warning'); return; }
	var format = formatById(DB.format);
	var spec = DB.flyer;
	resolveImageDataUrl(spec.image && spec.image.url, function (dataUrl) {
		var html = buildExportHtml(spec, format, dataUrl || '');
		var ok = downloadTextFile(fileBaseName(spec, format) + '.html', html, 'text/html;charset=utf-8');
		notify(ok ? 'Standalone HTML saved.' : 'Download was blocked - use Copy HTML instead.', ok ? 'success' : 'warning');
	});
}
function copyHtmlToClipboard() {
	if (!DB.flyer) { notify('Build a flyer first - describe it in the chat.', 'warning'); return; }
	var format = formatById(DB.format);
	copyText(buildExportHtml(DB.flyer, format), 'Standalone HTML copied');
}
function exportPng() {
	if (!DB.flyer) { notify('Build a flyer first - describe it in the chat.', 'warning'); return; }
	var format = formatById(DB.format);
	var spec = DB.flyer;
	setExportBusy(true);
	buildFlyerSvgForPng(spec, format, function (buildErr, built) {
		if (buildErr || !built) {
			setExportBusy(false);
			notify('PNG export failed: ' + (buildErr || 'the flyer could not be prepared') + '.', 'error');
			return;
		}
		rasterizeSvgToPng(built.svg, format.w, format.h, function (err, pngDataUrl) {
			setExportBusy(false);
			if (err) {
				notify('PNG export failed: ' + err + '.', 'error');
				return;
			}
			var ok = downloadDataUrl(fileBaseName(spec, format) + '.png', pngDataUrl);
			var missingCount = (built.warnings || []).length;
			var warningNote = missingCount ? ' without ' + missingCount + ' photo' + (missingCount === 1 ? '' : 's') + ' (the CMS could not fetch it)' : '';
			if (warningNote) notify((ok ? 'PNG image saved' : 'PNG prepared but the browser blocked the download') + warningNote + '.', 'warning');
			else notify(ok ? 'PNG image saved.' : 'PNG prepared but the browser blocked the download.', ok ? 'success' : 'warning');
		});
	});
}

/* ══ Flyer quality checks (live, client-side) ══ */
function cssColorChannels(cssColor) {
	var value = String(cssColor || '').trim();
	var match = value.match(/^rgba?\(([^)]+)\)$/i);
	if (match) {
		var parts = match[1].split(',');
		if (parts.length < 3) return null;
		var red = parseFloat(parts[0]), green = parseFloat(parts[1]), blue = parseFloat(parts[2]);
		var alpha = parts.length > 3 ? parseFloat(parts[3]) : 1;
		if (!isFinite(red) || !isFinite(green) || !isFinite(blue) || !isFinite(alpha)) return null;
		return { r: red, g: green, b: blue, a: alpha };
	}
	var hex = normalizeHex(value);
	if (!hex) return null;
	var rgb = hexToRgb(hex);
	return { r: rgb.r, g: rgb.g, b: rgb.b, a: 1 };
}
function contrastRatioForChannels(textChannels, bgChannels) {
	if (!textChannels || !bgChannels) return 0;
	function luminance(channels) {
		var values = [channels.r, channels.g, channels.b].map(function (channel) {
			var c = channel / 255;
			return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
		});
		return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
	}
	var a = luminance(textChannels), b = luminance(bgChannels);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
function overrideTextHexForCheck(spec, textColor) {
	var palette = effectivePalette(spec);
	if (textColor === 'accent') return palette.accent;
	if (textColor === 'muted') return palette.muted;
	if (textColor === 'ink') return palette.ink;
	return normalizeHex(textColor || '');
}
function estimateOverrideBackgroundHex(spec, info, override) {
	var palette = effectivePalette(spec);
	var styleId = override.blockStyle || (info && info.block ? info.block.style : '');
	var type = info && info.kind === 'block' ? info.type : '';
	if (type === 'hero') return styleId === 'band' ? palette.accent : (styleId === 'boxed' ? palette.panel : palette.bg);
	if (type === 'offer') {
		if (styleId === 'ribbon' || styleId === 'circle') return palette.accent;
		if (styleId === 'banner') return palette.ink;
		if (styleId === 'ticket') return palette.panel;
	}
	if (type === 'cta') {
		if (styleId === 'pill') return palette.accent;
		if (styleId === 'bar') return palette.ink;
		if (styleId === 'box') return palette.panel;
		if (styleId === 'split') return palette.soft;
	}
	if (type === 'facts' && (styleId === 'chips' || styleId === 'grid')) return palette.panel;
	if (type === 'points' && styleId === 'cards') return palette.panel;
	if (type === 'points' && styleId === 'pills') return palette.soft;
	if (type === 'list' && styleId === 'cards') return palette.panel;
	if (type === 'menu' && styleId === 'cards') return palette.panel;
	if (type === 'schedule' && styleId === 'cards') return palette.panel;
	if (type === 'contact' && (styleId === 'pills' || styleId === 'grid')) return palette.panel;
	if (type === 'quote' && styleId === 'boxed') return palette.panel;
	if (type === 'footer' && styleId === 'band') return palette.soft;
	return palette.bg;
}
function measureOverrideContrast() {
	_overrideContrastInfo = {};
	var scaled = el('fl-scaled');
	if (!scaled) return;
	var flyer = scaled.querySelector('.fl-flyer');
	if (!flyer) return;
	var targets = scaled.querySelectorAll('[data-fl-target].fl-ov-color');
	for (var i = 0; i < targets.length; i++) {
		var node = targets[i];
		var targetId = node.getAttribute('data-fl-target');
		if (!targetId) continue;
		var textChannels = cssColorChannels(getComputedStyle(node).color);
		var bgChannels = null;
		var walker = node;
		while (walker && !bgChannels) {
			var computedBg = cssColorChannels(getComputedStyle(walker).backgroundColor);
			if (computedBg && computedBg.a > 0.05) bgChannels = computedBg;
			if (walker === flyer) break;
			walker = walker.parentElement;
		}
		if (!bgChannels && DB.flyer) bgChannels = cssColorChannels(effectivePalette(DB.flyer).bg);
		if (textChannels && bgChannels) {
			_overrideContrastInfo[targetId] = { ratio: Math.round(contrastRatioForChannels(textChannels, bgChannels) * 10) / 10 };
		}
	}
}
function runFlyerChecks(spec, format) {
	var checks = [];
	function add(level, text) { checks.push({ level: level, text: text }); }
	if (!spec) return checks;
	var headlineLength = spec.headline ? spec.headline.length : 0;
	if (!headlineLength) add('bad', 'Headline is missing');
	else if (headlineLength <= 44) add('ok', 'Headline length ' + headlineLength + '/44 — reads at a glance');
	else add('warn', 'Headline is ' + headlineLength + ' characters — aim for 6 words or fewer');
	var words = displayWordCount(spec);
	if (words <= format.wordBudget) add('ok', words + ' words — within the ' + format.wordBudget + '-word budget for this format');
	else add('warn', words + ' words — over the ' + format.wordBudget + '-word budget; trim to stay scannable');
	if (spec.cta && spec.cta.label) add('ok', 'Call to action: "' + truncate(spec.cta.label, 44) + '"');
	else add('warn', 'No call to action — tell the reader what to do next');
	if (specHasLinkOrContact(spec)) add('ok', 'Link or contact detail present');
	else add('warn', 'No link, email or phone — the PDF has nothing clickable to act on');
	if (spec.facts && spec.facts.length) add('ok', spec.facts.length + ' key fact' + (spec.facts.length > 1 ? 's' : '') + ' (when / where / price)');
	else add('warn', 'No key facts — add the date, time, place or price');
	if (spec.points && spec.points.length > 4) add('warn', 'More than 4 bullet points — keep the 4 strongest');
	var palette = effectivePalette(spec);
	var inkContrast = contrastRatio(palette.ink, palette.bg);
	var accentContrast = contrastRatio(palette.onAccent, palette.accent);
	if (inkContrast >= 4.5 && accentContrast >= 3) add('ok', 'Colour contrast passes (text ' + inkContrast.toFixed(1) + ':1, accent ' + accentContrast.toFixed(1) + ':1)');
	else add('warn', 'Colour contrast is low (' + inkContrast.toFixed(1) + ':1 text, ' + accentContrast.toFixed(1) + ':1 accent) — change palette or accent');
	if (spec.image && spec.image.url) add(spec.image.alt ? 'ok' : 'warn', spec.image.alt ? 'Photo included with alt text' : 'Photo has no alt text');
	if (spec.logo && spec.logo.url) add('ok', 'Company logo included (' + spec.logo.placement + ', ' + spec.logo.size + ')');
	if (spec.freeDesign && spec.freeDesign.html) add('ok', 'Free design: custom HTML/CSS (sanitised and scoped)');
	else if (spec.blocks && spec.blocks.length) add('ok', 'Custom block layout: ' + spec.blocks.length + ' blocks');
	if (spec.cta && spec.cta.url && spec.cta.url.length > 64) add('warn', 'The CTA link is long — show a short link in detail and keep the full URL in the link');
	if (spec.image && spec.image.url) {
		if (photoCreditText(spec)) add('ok', 'Photo credit included: ' + truncate(spec.image.credit, 54));
		else if (imageCreditIsRequired(spec.image)) add('warn', 'Photo licence requires a credit line - ask the AI to copy the credit');
		else if (spec.image.creditRequired === false) add('ok', 'Photo credit not required for this licence');
	}
	if (spec.blocks && spec.blocks.length) {
		var hasTableBlock = false, hasTimetableBlock = false, hasListBlock = false;
		spec.blocks.forEach(function (block) {
			if (block.type === 'table') hasTableBlock = true;
			if (block.type === 'timetable') hasTimetableBlock = true;
			if (block.type === 'list') hasListBlock = true;
		});
		if (hasTableBlock) add('ok', 'Table block: ' + (spec.blocks.filter(function (b) { return b.type === 'table'; })[0].rows.length) + ' rows');
		if (hasTimetableBlock) add('ok', 'Timetable block: ' + (spec.blocks.filter(function (b) { return b.type === 'timetable'; })[0].slots.length) + ' time slots');
		if (hasListBlock) add('ok', 'Detailed list block included');
	}
	var validOverrides = normalizeOverrides(spec.overrides || {}, spec);
	var overrideTargetIds = Object.keys(validOverrides);
	if (overrideTargetIds.length) {
		add('ok', 'Style overrides active: ' + overrideTargetIds.length + ' (validated, preview and exports)');
		overrideTargetIds.forEach(function (targetId) {
			var override = validOverrides[targetId];
			var info = targetInfoById(spec, targetId);
			if (!override.textColor) return;
			var ratioInfo = _overrideContrastInfo && _overrideContrastInfo[targetId];
			var ratio = ratioInfo ? ratioInfo.ratio : 0;
			if (!ratio) {
				var textHex = overrideTextHexForCheck(spec, override.textColor);
				var bgHex = estimateOverrideBackgroundHex(spec, info, override);
				if (textHex && bgHex) ratio = Math.round(contrastRatio(textHex, bgHex) * 10) / 10;
			}
			var label = info ? info.label : targetId;
			if (ratio >= 4.5) add('ok', 'Text colour contrast on ' + label + ': ' + ratio.toFixed(1) + ':1');
			else if (ratio > 0) add('warn', 'Text colour contrast on ' + label + ' is low: ' + ratio.toFixed(1) + ':1 — choose a stronger colour or reset style');
			else add('warn', 'Text colour contrast on ' + label + ' could not be measured — check the chosen colour');
		});
	}
	if (_readabilityInfo) {
		if (format.kind === 'screen') {
			if (_readabilityInfo.screenPx >= 12) add('ok', 'Mobile text: smallest line is about ' + _readabilityInfo.screenPx + ' px on a 390 px phone');
			else add('warn', 'Smallest text is about ' + _readabilityInfo.screenPx + ' px on a 390 px phone (' + (_readabilityInfo.text || 'small text') + ') — raise it or cut words');
		} else {
			if (_readabilityInfo.printPt >= 8) add('ok', 'Print text: smallest line is about ' + _readabilityInfo.printPt + ' pt');
			else add('warn', 'Smallest print text is about ' + _readabilityInfo.printPt + ' pt — raise it');
		}
	}
	if (_overflowInfo && _overflowInfo.overflow) add('bad', 'Content is taller than the frame — remove a point, shorten the headline or switch template');
	return checks;
}

/* ══ Runtime state ══ */
var DB = defaultDB();
var CHAT = { messages: [] };
var CHAT_PLACEHOLDER = 'Describe the flyer: what, when, where, price, contact…';
var _sessions = [];
var _sessionsLoaded = false;
var _sessionsError = false;
var _activeSessionId = '';
var _aiBusy = false;
var _aiStageText = '';
var _aiStreamChars = 0;
var _aiRequestId = 0;
var _aiWatchdog = null;
var _exportBusy = false;
var _pendingImage = null;
var _referenceBusy = false;
var _imageLibrary = { query: '', source: 'commons', results: [], searchedQuery: '', searching: false, loadingMore: false, hasMore: false, pageNumber: 1, picking: '', error: '', thumbCache: {}, searchToken: 0, urlDraft: '' };
var _imageDataCache = {};
var _overflowInfo = null;
var _readabilityInfo = null;
var _overrideContrastInfo = {};
var _elementSelection = null;
var _readOnly = false;
var _user = null;
var _noIdentity = false;
var _userPollTimers = [];
var _lastStagedJson = '';
var _warnedSave = false;
var _modalClickHandler = null;
var _toastTimer = null;
var _sharedScope = {
	scope: '',
	loading: false,
	loaded: false,
	version: undefined,
	memory: null,
	media: [],
	flyers: [],
	errors: { memory: '', media: '' },
	memoryStatus: '',
	queue: [],
	saving: false
};
var _sharedModalTab = 'photos';
var _sharedModalOpen = false;
var _sharedMemoryDraft = null;
var _designsModalTab = 'versions';
var _altRenameId = '';
var _designStatus = '';
var _previewSideTab = 'checks';
var _companyProfiles = [];
var _companyProfile = null;
var _companyProfileLoading = false;
var _companyProfileError = '';

/* ══ Persistence ══ */
function persist(skipAutoSave) {
	syncActiveAlternative();
	if (_sharedScope && _sharedScope.memory) DB.localMemory = cloneSharedValue(normalizeSharedMemory(_sharedScope.memory));
	updateChatCache();
	_lastStagedJson = JSON.stringify(DB);
	try { tool.setValue(DB); } catch (e) {}
	if (!skipAutoSave) autoSave();
}
function autoSave() {
	if (_readOnly || typeof tool.requestSave !== 'function') return;
	try {
		tool.requestSave(function (err, ok) {
			if ((err || !ok) && !_warnedSave) {
				_warnedSave = true;
				console.warn('[Flyer] requestSave not available:', err || 'denied');
			}
		});
	} catch (e) {}
}
function updateChatCache() {
	DB.chatCache = {
		sessionId: _activeSessionId || '',
		messages: CHAT.messages.slice(-20).map(function (message) {
			var copy = {
				role: message.role,
				text: truncate(String(message.text || ''), 2000),
				time: message.time || nowIso(),
				userId: message.userId || '',
				userName: message.userName || ''
			};
			if (message.kind) copy.kind = message.kind;
			if (Array.isArray(message.suggestions)) copy.suggestions = normalizeSuggestions(message.suggestions);
			if (message.meta) copy.meta = message.meta;
			if (message.isError) copy.isError = true;
			return copy;
		})
	};
}

/* ══ Identity and permissions ══ */
function getUserSafe() { try { return tool.getUser ? tool.getUser() : null; } catch (e) { return null; } }
function hasUserApi() { try { return typeof tool.getUser === 'function'; } catch (e) { return false; } }
function userCanEdit(user) {
	if (!user) return false;
	var roles = Array.isArray(user.roles) ? user.roles : [];
	for (var i = 0; i < roles.length; i++) {
		if (roles[i] === 'admin' || roles[i] === 'owner' || roles[i] === 'developer' || roles[i] === 'user-manager' || roles[i] === 'editor') return true;
	}
	if (user.effectiveAccess && (user.effectiveAccess.isEditor || user.effectiveAccess.isManager)) return true;
	return false;
}
function canEditNow() {
	if (_readOnly) return false;
	if (_noIdentity) return true;
	return userCanEdit(_user);
}
function startUserPolling() {
	var delays = [400, 1200, 2600, 5000];
	delays.forEach(function (delay) {
		_userPollTimers.push(setTimeout(function () {
			if (_noIdentity || userCanEdit(_user)) return;
			var user = getUserSafe();
			if (user) { _user = user; lockUI(_readOnly); return; }
			if (delay === 5000 && !hasUserApi()) { _noIdentity = true; lockUI(_readOnly); }
		}, delay));
	});
	_userPollTimers.push(setTimeout(function () {
		if (!getUserSafe() && !hasUserApi()) { _noIdentity = true; lockUI(_readOnly); }
	}, 5300));
}
function lockUI(readOnlyFromHost) {
	if (typeof readOnlyFromHost === 'boolean') _readOnly = readOnlyFromHost;
	var locked = !canEditNow();
	var app = el('fl-app');
	if (app) app.classList.toggle('fl-readonly', locked);
	var banner = el('fl-ro-banner');
	if (banner) banner.style.display = locked ? 'block' : 'none';
	var input = el('fl-chat-input');
	if (input) input.disabled = locked || _aiBusy;
	var sendBtn = el('btn-chat-send');
	if (sendBtn) sendBtn.disabled = locked || _aiBusy;
	var attach = el('btn-attach');
	if (attach) attach.disabled = locked;
	var referenceBtn = el('btn-reference');
	if (referenceBtn) referenceBtn.disabled = locked || _referenceBusy;
	var referenceClear = el('btn-ref-clear');
	if (referenceClear) referenceClear.disabled = locked;
	var newChat = el('btn-new-chat');
	if (newChat) newChat.disabled = locked;
	renderPreviewSide();
	renderElementBar();
}

/* ══ Chat session storage (ai-chat-sessions-uniconbaseapps, instance scope) ══ */
function resolveInstanceId() {
	if (DB._instanceId && DB._instanceId.length > 20) return DB._instanceId;
	var parentRecordId = '';
	try {
		var search = window.location.search || '';
		var match = search.match(/[?&](objectId|recordId)=([^&?#]+)/);
		if (match) parentRecordId = decodeURIComponent(match[2]);
	} catch (e) {}
	if (!parentRecordId) parentRecordId = String(readParamSafe('objectId', '') || readParamSafe('recordId', '') || '');
	if (!parentRecordId) {
		try {
			var fields = tool.getFields ? tool.getFields() : null;
			if (fields && (fields._id || fields.id)) parentRecordId = String(fields._id || fields.id);
		} catch (e) {}
	}
	var suffix = Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
	DB._instanceId = parentRecordId ? 'fl_' + parentRecordId : 'flinst_' + suffix;
	return DB._instanceId;
}
function sanitizeSessionMessages(raw) {
	if (!Array.isArray(raw)) return [];
	return raw.filter(function (message) {
		return message && (message.role === 'user' || message.role === 'ai') && typeof message.text === 'string';
	}).map(function (message) {
		var copy = {
			role: message.role,
			text: String(message.text),
			time: message.time || nowIso(),
			userId: message.userId || '',
			userName: message.userName || ''
		};
		if (message.kind) copy.kind = message.kind;
		if (Array.isArray(message.suggestions)) copy.suggestions = normalizeSuggestions(message.suggestions);
		if (message.meta) copy.meta = message.meta;
		if (message.isError) copy.isError = true;
		return copy;
	});
}
function loadSessions(callback) {
	if (typeof tool.requestObjects !== 'function') {
		_sessionsError = true;
		_sessionsLoaded = true;
		if (callback) callback([]);
		return;
	}
	tool.requestObjects('query', { mainObjectType: SESSION_TYPE }, function (err, result) {
		if (err) {
			_sessionsError = true;
			_sessionsLoaded = true;
			console.warn('[Flyer] chat session query failed:', err);
			if (callback) callback([]);
			return;
		}
		var all = (result && result.objects) ? result.objects : [];
		var myInstanceId = resolveInstanceId();
		_sessions = [];
		all.forEach(function (obj) {
			var dcb = ((obj.productData || {}).data_categoriesBased || {});
			if (dcb._toolInstanceId === myInstanceId) _sessions.push(obj);
		});
		_sessions.sort(function (a, b) { return String(b.updated || '') > String(a.updated || '') ? 1 : -1; });
		_sessionsLoaded = true;
		if (callback) callback(_sessions);
	});
}
function createSession(callback) {
	if (_sessionsError || typeof tool.requestObjects !== 'function') { if (callback) callback(null); return; }
	var user = _user || getUserSafe() || {};
	tool.requestObjects('create', {
		mainObjectType: SESSION_TYPE,
		name: 'New Flyer',
		productData: {
			data_categoriesBased: {
				messages: [],
				createdAt: nowIso(),
				updatedAt: nowIso(),
				createdBy: { userId: user.id || 'anon', userName: user.name || 'User' },
				_toolInstanceId: resolveInstanceId()
			}
		}
	}, function (err, result) {
		if (err || !result || !result.object) {
			_sessionsError = true;
			if (err) console.warn('[Flyer] chat session create failed:', err);
			if (callback) callback(null);
			return;
		}
		var session = result.object;
		if (session._parentObjectId && !DB._parentRecordId) DB._parentRecordId = session._parentObjectId;
		_sessions.unshift(session);
		if (callback) callback(session);
	});
}
function saveCurrentSession() {
	if (!_activeSessionId || _sessionsError || typeof tool.requestObjects !== 'function') return;
	tool.requestObjects('update', {
		mainObjectType: SESSION_TYPE,
		objectId: _activeSessionId,
		productData: { data_categoriesBased: { messages: CHAT.messages, updatedAt: nowIso() } }
	}, function (err) { if (err) console.warn('[Flyer] chat session save failed:', err); });
}
function autoTitleSession() {
	if (!_activeSessionId || _sessionsError || typeof tool.requestObjects !== 'function') return;
	var session = null;
	for (var i = 0; i < _sessions.length; i++) if (_sessions[i].id === _activeSessionId) session = _sessions[i];
	if (!session || (session.name && session.name !== 'New Chat' && session.name !== 'New Flyer')) return;
	var firstUser = null;
	for (var j = 0; j < CHAT.messages.length; j++) {
		if (CHAT.messages[j].role === 'user' && CHAT.messages[j].text) { firstUser = CHAT.messages[j]; break; }
	}
	if (!firstUser) return;
	var title = cleanText(firstUser.text, 60);
	tool.requestObjects('update', { mainObjectType: SESSION_TYPE, objectId: _activeSessionId, name: title }, function () {
		session.name = title;
	});
}
function ensureChatSession(callback) {
	if (_activeSessionId) { callback(); return; }
	if (_sessionsError || typeof tool.requestObjects !== 'function') { _sessionsError = true; callback(); return; }
	createSession(function (session) {
		if (!session) { callback(); return; }
		_activeSessionId = session.id;
		DB.activeSessionId = session.id;
		persist(true);
		callback();
	});
}

/* ══ AI call pipeline ══ */
function setAiBusy(busy, stageText) {
	_aiBusy = !!busy;
	if (busy) {
		_aiStageText = stageText || 'Designing your flyer…';
		_aiStreamChars = 0;
	} else {
		_aiStageText = '';
	}
	if (_aiWatchdog) { clearTimeout(_aiWatchdog); _aiWatchdog = null; }
	if (busy) {
		_aiWatchdog = setTimeout(function () {
			if (!_aiBusy) return;
			_aiRequestId += 1;
			_aiBusy = false;
			_aiStageText = '';
			appendAiMessage({ text: 'The AI took too long to respond. Please try again.', kind: 'error', isError: true, suggestions: [] });
			renderChat();
			lockUI(_readOnly);
			persist();
		}, 130000);
	}
	lockUI(_readOnly);
	renderChat();
}
function updateAiProgress() {
	var progressText = _aiStageText + (_aiStreamChars ? ' (' + _aiStreamChars + ' chars)' : '');
	var status = el('fl-chat-status');
	if (status && _aiBusy) status.textContent = progressText;
	var thinkingText = el('fl-thinking-text');
	if (thinkingText && _aiBusy) thinkingText.textContent = progressText;
}
function callFlyerAi(prompt, done) {
	_aiRequestId += 1;
	var requestId = _aiRequestId;
	var finished = false;
	function finish(err, text) {
		if (finished || requestId !== _aiRequestId) return;
		finished = true;
		done(err, text);
	}
	function runRequestAi() {
		if (typeof tool.requestAI !== 'function') { finish('AI is not configured on this field (tool.requestAI is missing).', null); return; }
		try {
			tool.requestAI(prompt, '', function (err, text) {
				if (err && !text) finish(err, null);
				else finish(err || null, text);
			});
		} catch (e) { finish(e && e.message ? e.message : 'AI request failed', null); }
	}
	if (typeof tool.requestAIStream === 'function') {
		var streamStarted = false;
		try {
			tool.requestAIStream(prompt, '', {
				onToken: function (token) {
					if (requestId !== _aiRequestId) return;
					streamStarted = true;
					_aiStreamChars += token ? String(token).length : 0;
					updateAiProgress();
				},
				onComplete: function (fullText) { finish(null, fullText); },
				onError: function (err) {
					if (streamStarted) { finish(err || 'AI stream failed', null); return; }
					runRequestAi();
				}
			});
		} catch (e) { runRequestAi(); }
	} else {
		runRequestAi();
	}
}
function sendChatMessage(rawText) {
	var text = cleanText(rawText, 4000);
	if (!text) return;
	if (_aiBusy) { notify('The AI is still designing — wait a moment.', 'info'); return; }
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	appendUserMessage(text);
	renderChat();
	persist(true);
	ensureChatSession(function () {
		saveCurrentSession();
		autoTitleSession();
		var prompt = buildAiPrompt(text);
		setAiBusy(true, 'Designing your flyer…');
		callFlyerAi(prompt, function (err, responseText) {
			handleAiCompletion(err, responseText);
		});
	});
}
function appendUserMessage(text) {
	var user = _user || getUserSafe() || {};
	CHAT.messages.push({ role: 'user', text: text, time: nowIso(), userId: String(user.id || 'anon'), userName: String(user.name || 'User') });
}
function appendAiMessage(message) {
	CHAT.messages.push({
		role: 'ai',
		text: String(message.text || ''),
		time: nowIso(),
		userId: 'ai',
		userName: 'FlyerDirector',
		kind: message.kind || 'chat',
		suggestions: Array.isArray(message.suggestions) ? message.suggestions.slice(0, 4) : [],
		meta: message.meta || null,
		isError: !!message.isError
	});
}
function handleAiCompletion(err, responseText) {
	setAiBusy(false);
	if (err && !responseText) {
		appendAiMessage({ text: 'The AI request failed: ' + err, kind: 'error', isError: true, suggestions: [] });
		renderChat();
		saveCurrentSession();
		persist();
		return;
	}
	var result = interpretAiResponse(responseText, DB.format);
	if (result.action === 'build' && result.spec) {
		applyFlyerBuild(result.spec, result.summary, result.suggestions, result.remember);
		return;
	}
	appendAiMessage({
		text: result.reply || 'OK.',
		kind: result.action === 'clarify' ? 'clarify' : 'chat',
		suggestions: result.suggestions || []
	});
	renderChat();
	saveCurrentSession();
	persist();
	lockUI(_readOnly);
}
function applyFlyerBuild(spec, summary, suggestions, remember) {
	var previousOverrides = (DB.flyer && DB.flyer.overrides) ? DB.flyer.overrides : {};
	var incomingOverrides = spec && spec.overrides ? spec.overrides : {};
	if (DB.designMode === 'free') {
		if (DB.paletteChoice) { spec.palette = DB.paletteChoice; spec.accent = ''; }
	} else {
		if (DB.styleChoice) { spec.template = DB.styleChoice; spec.blocks = []; spec.layout = 'auto'; }
		if (DB.paletteChoice) { spec.palette = DB.paletteChoice; spec.accent = ''; }
		if (spec.freeDesign) delete spec.freeDesign;
	}
	if (_pendingImage && _pendingImage.url) {
		if (!spec.image || !spec.image.url) {
			spec.image = { url: _pendingImage.url, alt: spec.headline };
		}
		if (spec.image && spec.image.url === _pendingImage.url) {
			if (_pendingImage.creditRequired === false) {
				delete spec.image.credit;
				delete spec.image.creditUrl;
				spec.image.creditRequired = false;
			} else {
				if (_pendingImage.credit && !spec.image.credit) spec.image.credit = _pendingImage.credit;
				if (_pendingImage.creditUrl && !spec.image.creditUrl) spec.image.creditUrl = _pendingImage.creditUrl;
				if (_pendingImage.credit) spec.image.creditRequired = true;
			}
			if (_pendingImage.license && !spec.image.license) spec.image.license = _pendingImage.license;
		}
	}
	var previousFlyerImage = DB.flyer && DB.flyer.image;
	if (spec.image && spec.image.url && previousFlyerImage && previousFlyerImage.url === spec.image.url) {
		if (!spec.image.license && previousFlyerImage.license) spec.image.license = previousFlyerImage.license;
		if (previousFlyerImage.creditRequired === false) {
			delete spec.image.credit;
			delete spec.image.creditUrl;
			spec.image.creditRequired = false;
		} else if (!spec.image.credit && previousFlyerImage.credit) spec.image.credit = previousFlyerImage.credit;
		if (!spec.image.creditUrl && previousFlyerImage.creditUrl) spec.image.creditUrl = previousFlyerImage.creditUrl;
	}
	_pendingImage = null;
	_elementSelection = null;
	renderAttachCard();
	resetChatPlaceholder();
	applySpecOverrides(spec, mergeOverridesForSpec(previousOverrides, incomingOverrides, spec));
	DB.flyer = spec;
	DB.flyerFormat = DB.format;
	pushHistoryEntry(spec, DB.format, spec.headline);
	rememberFlyerInSharedScope(spec, remember);
	var suggestList = (suggestions && suggestions.length) ? suggestions.slice() : (spec.suggestions || []).slice();
	if (!suggestList.length) suggestList = ['Switch the flyer style to Ticket', 'Make the headline shorter and bolder', 'Add a photo to the flyer'];
	if (_companyProfile && _companyProfile.logos && _companyProfile.logos.length && !(spec.logo && spec.logo.url)) {
		var hasLogoHint = suggestList.some(function (item) { return /logo/i.test(String(item || '')); });
		if (!hasLogoHint) {
			suggestList = suggestList.slice(0, 3);
			suggestList.push('Add the company logo to the header');
		}
	}
	appendAiMessage({
		text: summary || spec.summary || 'Flyer updated.',
		kind: 'build',
		suggestions: suggestList,
		meta: { template: spec.template, palette: spec.palette }
	});
	renderAll();
	saveCurrentSession();
	persist();
	if (window.matchMedia && window.matchMedia('(max-width: 1040px)').matches) {
		var wrap = el('fl-stage-wrap');
		if (wrap && wrap.scrollIntoView) { try { wrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }
	}
}
function pushHistoryEntry(spec, formatId, label) {
	var serialized = JSON.stringify(spec);
	if (DB.history.length && DB.history[0].format === formatId && JSON.stringify(DB.history[0].flyer) === serialized) return;
	DB.history.unshift({ id: uid('hist'), at: nowIso(), label: cleanText(label, 80) || spec.headline, format: formatId, flyer: JSON.parse(serialized) });
	if (DB.history.length > HISTORY_MAX) DB.history = DB.history.slice(0, HISTORY_MAX);
}
function flyerAlreadyInHistory(spec) {
	var serialized = JSON.stringify(spec);
	for (var i = 0; i < DB.history.length; i++) if (JSON.stringify(DB.history[i].flyer) === serialized) return true;
	return false;
}
function resetChatPlaceholder() {
	var input = el('fl-chat-input');
	if (input) input.placeholder = CHAT_PLACEHOLDER;
}

/* ══ UI rendering ══ */
function injectFlyerCss() {
	if (el('fl-flyer-style')) return;
	var styleNode = document.createElement('style');
	styleNode.id = 'fl-flyer-style';
	styleNode.textContent = FLYER_CSS;
	(document.head || document.documentElement).appendChild(styleNode);
}
function formatGlyphHtml(format, maxSize) {
	var ratio = format.w / format.h;
	var glyphWidth, glyphHeight;
	if (ratio >= 1) { glyphWidth = maxSize; glyphHeight = Math.max(8, Math.round(maxSize / ratio)); }
	else { glyphHeight = maxSize; glyphWidth = Math.max(8, Math.round(maxSize * ratio)); }
	return '<i style="width:' + glyphWidth + 'px;height:' + glyphHeight + 'px"></i>';
}
function renderFormatBar() {
	var menu = el('fl-formats');
	if (!menu) return;
	var current = DB.format;
	var currentFormat = formatById(current);
	var nameNode = el('fl-format-current-name');
	var hintNode = el('fl-format-current-hint');
	var glyphNode = el('fl-format-glyph');
	if (nameNode) nameNode.textContent = currentFormat.name;
	if (hintNode) hintNode.textContent = currentFormat.hint;
	if (glyphNode) glyphNode.innerHTML = formatGlyphHtml(currentFormat, 18);
	menu.innerHTML = FORMATS.map(function (format) {
		var active = format.id === current;
		return '<button type="button" class="fl-format-option' + (active ? ' active' : '') + '" data-format="' + format.id + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '" title="' + escAttr(format.name + ' — ' + format.hint) + '">' +
			'<span class="fl-format-glyph" aria-hidden="true">' + formatGlyphHtml(format, 18) + '</span>' +
			'<span class="fl-format-text"><span class="fl-format-name">' + esc(format.name) + '</span>' +
			'<span class="fl-format-hint">' + esc(format.hint) + '</span></span>' +
			'<span class="fl-format-option-check" aria-hidden="true">✓</span></button>';
	}).join('');
}
var AUTO_PALETTE_SWATCH = 'conic-gradient(from 210deg, #EA580C, #15803D, #0369A1, #6D28D9, #BE185D, #EA580C)';
var DESIGN_MENUS = [
	{ id: 'fl-format-picker', triggerId: 'fl-format-trigger', menuId: 'fl-formats' },
	{ id: 'fl-style-picker', triggerId: 'fl-style-trigger', menuId: 'fl-style-menu' },
	{ id: 'fl-palette-picker', triggerId: 'fl-palette-trigger', menuId: 'fl-palette-menu' }
];
function designMenuById(pickerId) {
	for (var i = 0; i < DESIGN_MENUS.length; i++) if (DESIGN_MENUS[i].id === pickerId) return DESIGN_MENUS[i];
	return null;
}
function setDesignMenuOpen(config, open) {
	if (!config) return;
	var picker = el(config.id), trigger = el(config.triggerId), menu = el(config.menuId);
	if (!picker || !trigger || !menu) return;
	menu.hidden = !open;
	picker.classList.toggle('is-open', !!open);
	trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
}
function closeDesignMenus(exceptId) {
	DESIGN_MENUS.forEach(function (config) { if (config.id !== exceptId) setDesignMenuOpen(config, false); });
}
function toggleDesignMenu(config) {
	var menu = el(config.menuId);
	if (!menu) return;
	var willOpen = menu.hidden;
	closeDesignMenus(config.id);
	setDesignMenuOpen(config, willOpen);
	if (!willOpen) return;
	var options = qsa('button[role="option"]', menu);
	var activeOption = null;
	for (var i = 0; i < options.length; i++) if (options[i].classList.contains('active')) activeOption = options[i];
	var focusTarget = activeOption || options[0];
	if (focusTarget && focusTarget.focus) { try { focusTarget.focus(); } catch (e) {} }
}
function handleDesignMenuKeydown(config, event) {
	var menu = el(config.menuId);
	var trigger = el(config.triggerId);
	if (!menu) return;
	if (event.key === 'Escape') {
		event.stopPropagation();
		setDesignMenuOpen(config, false);
		if (trigger && trigger.focus) { try { trigger.focus(); } catch (e) {} }
		return;
	}
	if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
	var options = qsa('button[role="option"]', menu);
	if (!options.length) return;
	var currentIndex = options.indexOf(document.activeElement);
	var nextIndex = currentIndex;
	if (event.key === 'Home') nextIndex = 0;
	else if (event.key === 'End') nextIndex = options.length - 1;
	else if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % options.length;
	else nextIndex = (currentIndex - 1 + options.length) % options.length;
	event.preventDefault();
	try { options[nextIndex].focus(); } catch (e) {}
}
function paletteSwatchBackground(palette) {
	if (!palette) return AUTO_PALETTE_SWATCH;
	return 'linear-gradient(135deg, ' + palette.accent + ' 0 46%, ' + palette.bg + ' 46% 72%, ' + palette.accent2 + ' 72% 100%)';
}
function currentPaletteForDot() {
	if (DB.flyer) return effectivePalette(DB.flyer);
	if (DB.paletteChoice && PALETTES[DB.paletteChoice]) return PALETTES[DB.paletteChoice];
	return null;
}
function renderDesignControls() {
	var app = el('fl-app');
	if (app) app.classList.toggle('fl-free-mode', DB.designMode === 'free');
	var freeBtn = el('btn-free-mode');
	if (freeBtn) {
		var freeOn = DB.designMode === 'free';
		freeBtn.setAttribute('aria-pressed', freeOn ? 'true' : 'false');
		freeBtn.classList.toggle('is-on', freeOn);
		freeBtn.title = freeOn
			? 'Free design mode is ON: the AI writes custom HTML/CSS. Click for the structured JSON design system.'
			: 'Free design mode: the AI writes custom HTML/CSS for a unique look. Off: structured JSON design with components.';
	}
	var styleChoice = DB.styleChoice || '';
	var styleName = styleChoice ? templateById(styleChoice).name : 'Auto';
	var styleCurrent = el('fl-style-current');
	if (styleCurrent) styleCurrent.textContent = styleName;
	var styleTrigger = el('fl-style-trigger');
	if (styleTrigger) {
		styleTrigger.title = styleChoice
			? 'Flyer style: ' + templateById(styleChoice).name + ' — click to change'
			: 'Flyer style: Auto — the AI picks the style that fits the subject. Click to choose one.';
	}
	var styleMenu = el('fl-style-menu');
	if (styleMenu) {
		var styleHtml = '<button type="button" class="fl-menu-option' + (styleChoice ? '' : ' active') + '" role="option" aria-selected="' + (styleChoice ? 'false' : 'true') + '" data-style-choice="" title="Let the AI choose the style that best fits the subject">' +
			'<span class="fl-option-main"><span class="fl-option-name">Auto</span><span class="fl-option-hint">AI picks the best fit for the subject</span></span>' +
			'<span class="fl-option-check" aria-hidden="true">✓</span></button>';
		TEMPLATES.forEach(function (template) {
			var active = styleChoice === template.id;
			styleHtml += '<button type="button" class="fl-menu-option' + (active ? ' active' : '') + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '" data-style-choice="' + escAttr(template.id) + '" title="' + escAttr(template.guide) + '">' +
				'<span class="fl-option-main"><span class="fl-option-name">' + esc(template.name) + '</span><span class="fl-option-hint">' + esc(template.hint || '') + '</span></span>' +
				'<span class="fl-option-check" aria-hidden="true">✓</span></button>';
		});
		styleMenu.innerHTML = styleHtml;
	}
	var paletteChoice = DB.paletteChoice || '';
	var paletteDot = el('fl-palette-dot-inner');
	if (paletteDot) paletteDot.style.background = paletteSwatchBackground(currentPaletteForDot());
	var paletteTrigger = el('fl-palette-trigger');
	if (paletteTrigger) {
		paletteTrigger.title = paletteChoice
			? 'Colour set: ' + paletteName(paletteChoice) + ' — click to change'
			: 'Colour set: Auto — the AI picks the palette. Click to choose a predefined set.';
	}
	var paletteMenu = el('fl-palette-menu');
	if (paletteMenu) {
		var paletteHtml = '<button type="button" class="fl-palette-option' + (paletteChoice ? '' : ' active') + '" role="option" aria-selected="' + (paletteChoice ? 'false' : 'true') + '" data-palette-choice="" title="Let the AI choose the colour set">' +
			'<span class="fl-swatch" style="background:' + AUTO_PALETTE_SWATCH + '"></span><span>Auto</span></button>';
		PALETTE_IDS.forEach(function (paletteId) {
			var palette = PALETTES[paletteId];
			var active = paletteChoice === paletteId;
			paletteHtml += '<button type="button" class="fl-palette-option' + (active ? ' active' : '') + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '" data-palette-choice="' + escAttr(paletteId) + '" title="' + escAttr(palette.use) + '">' +
				'<span class="fl-swatch" style="background:' + paletteSwatchBackground(palette) + '"></span><span>' + esc(palette.name) + '</span></button>';
		});
		paletteMenu.innerHTML = paletteHtml;
	}
}
function selectStyleChoice(templateId) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var chosenId = TEMPLATE_IDS.indexOf(String(templateId || '')) > -1 ? String(templateId) : '';
	DB.styleChoice = chosenId;
	var applied = false;
	if (DB.flyer && chosenId) {
		DB.flyer.template = chosenId;
		if (DB.flyer.blocks && DB.flyer.blocks.length) DB.flyer.blocks = [];
		if (DB.flyer.freeDesign) delete DB.flyer.freeDesign;
		applySpecOverrides(DB.flyer, mergeOverridesForSpec(DB.flyer.overrides || {}, {}, DB.flyer));
		applied = true;
	}
	renderAll();
	persist();
	if (applied) notify('Style: ' + templateById(chosenId).name, 'success');
}
function selectPaletteChoice(paletteId) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var chosenId = PALETTE_IDS.indexOf(String(paletteId || '')) > -1 ? String(paletteId) : '';
	DB.paletteChoice = chosenId;
	var applied = false;
	if (DB.flyer && chosenId) {
		DB.flyer.palette = chosenId;
		DB.flyer.accent = '';
		applied = true;
	}
	renderAll();
	persist();
	if (applied) notify('Colour set: ' + paletteName(chosenId), 'success');
}
function setDesignMode(mode) {
	var next = mode === 'free' ? 'free' : 'json';
	if (DB.designMode === next) return;
	DB.designMode = next;
	renderAll();
	persist();
	notify(next === 'free' ? 'Free design mode on - the next request designs with custom HTML/CSS.' : 'JSON design mode on - the next request uses the structured design system.', 'success');
}
function toggleDesignMode() {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	setDesignMode(DB.designMode === 'free' ? 'json' : 'free');
}
function renderAll() {
	renderFormatBar();
	renderDesignControls();
	renderPreview();
	renderCaption();
	renderChecks();
	renderPreviewSide();
	renderChat();
	renderAttachCard();
	renderReferenceCard();
	renderDesignCounts();
	renderSharedScopeIndicator();
	updateExportButtons();
	updateFitButton();
	lockUI(_readOnly);
	try { tool.resize(); } catch (e) {}
}
function renderPreview() {
	var stage = el('fl-stage');
	var empty = el('fl-preview-empty');
	var meta = el('fl-preview-meta');
	var flag = el('fl-overflow-flag');
	_overflowInfo = null;
	_readabilityInfo = null;
	_overrideContrastInfo = {};
	if (!stage) return;
	var format = formatById(DB.format);
	if (!DB.flyer) {
		stage.innerHTML = '';
		if (empty) empty.style.display = 'flex';
		if (meta) meta.innerHTML = '<strong>' + format.w + ' × ' + format.h + ' px</strong>' + (format.kind === 'print' ? ' (' + format.pw + ' × ' + format.ph + ' mm)' : '');
		if (flag) flag.style.display = 'none';
		return;
	}
	if (empty) empty.style.display = 'none';
	stage.innerHTML = '<div class="fl-scaler" id="fl-scaler"><div class="fl-scaled" id="fl-scaled">' + renderFlyerHtml(DB.flyer, format) + '</div></div>';
	scalePreview();
	measureFlyerOverflow();
	measureFlyerReadability();
	measureOverrideContrast();
	if (flag) flag.style.display = (_overflowInfo && _overflowInfo.overflow) ? 'block' : 'none';
	var notes = [];
	var activeDesignAlternative = activeAlternative();
	if (activeDesignAlternative) notes.push('<strong>' + esc(activeDesignAlternative.name) + '</strong> · alternative');
	if (DB.flyer.freeDesign && DB.flyer.freeDesign.html) notes.push('<strong>Free HTML/CSS</strong>');
	else if (DB.flyer.blocks && DB.flyer.blocks.length) notes.push('<strong>Custom layout (' + esc(blockLayoutName(DB.flyer.layout)) + ' · ' + DB.flyer.blocks.length + ' blocks)</strong>');
	else notes.push('<strong>' + esc(templateById(DB.flyer.template).name) + '</strong>');
	notes.push('<strong>' + esc(paletteName(DB.flyer.palette)) + '</strong>');
	notes.push(esc(format.name) + ' ' + format.w + '×' + format.h + (format.kind === 'print' ? ' · ' + format.pw + '×' + format.ph + ' mm' : ''));
	if (DB.flyer.accent) notes.push(esc(DB.flyer.accent));
	if (DB.flyer.cta && DB.flyer.cta.url) notes.push('CTA linked');
	if (DB.flyerFormat && DB.flyerFormat !== DB.format) notes.push('made for ' + esc(formatById(DB.flyerFormat).name) + ' · Fit format');
	if (meta) meta.innerHTML = notes.join(' · ');
}
function scalePreview() {
	var scaler = el('fl-scaler');
	var wrap = el('fl-stage-wrap');
	if (!scaler || !wrap) return;
	var format = formatById(DB.format);
	var availableWidth = Math.max(120, wrap.clientWidth - 28);
	var availableHeight = Math.max(120, wrap.clientHeight - 28);
	var scale = Math.min(availableWidth / format.w, availableHeight / format.h, 1.2);
	if (!isFinite(scale) || scale <= 0) scale = 0.3;
	scaler.style.width = Math.round(format.w * scale) + 'px';
	scaler.style.height = Math.round(format.h * scale) + 'px';
	var scaled = el('fl-scaled');
	if (scaled) scaled.style.transform = 'scale(' + scale + ')';
}
function measureFlyerOverflow() {
	_overflowInfo = { overflow: false, px: 0 };
	var scaled = el('fl-scaled');
	if (!scaled) return;
	var flyer = scaled.querySelector('.fl-flyer');
	if (!flyer) return;
	var inner = flyer.querySelector('.fl-inner') || flyer.querySelector('.fl-free-root');
	if (!inner) return;
	var maxOverflow = 0;
	var children = inner.children;
	for (var i = 0; i < children.length; i++) {
		var child = children[i];
		var childPosition = '';
		try { childPosition = window.getComputedStyle(child).position; } catch (e) {}
		if (childPosition === 'absolute') continue;
		var bottom = child.offsetTop + child.offsetHeight;
		var overflowY = bottom - inner.clientHeight;
		if (overflowY > maxOverflow) maxOverflow = overflowY;
		var right = child.offsetLeft + child.offsetWidth;
		var overflowX = right - inner.clientWidth;
		if (overflowX > maxOverflow) maxOverflow = overflowX;
	}
	var scrollOverflow = inner.scrollHeight - inner.clientHeight;
	if (scrollOverflow > maxOverflow) maxOverflow = scrollOverflow;
	_overflowInfo = { overflow: maxOverflow > 2, px: Math.round(maxOverflow) };
}
function measureFlyerReadability() {
	_readabilityInfo = null;
	var scaled = el('fl-scaled');
	if (!scaled) return;
	var flyer = scaled.querySelector('.fl-flyer');
	if (!flyer) return;
	var format = formatById(DB.format);
	var scope = flyer.querySelector('.fl-inner') || flyer.querySelector('.fl-free-root');
	if (!scope) return;
	var nodes = scope.querySelectorAll('*');
	var smallestPhonePx = 0;
	var smallestText = '';
	for (var i = 0; i < nodes.length; i++) {
		var node = nodes[i];
		var tag = String(node.tagName || '').toLowerCase();
		if (tag === 'style' || tag === 'script' || tag === 'img' || tag === 'svg' || tag === 'path' || tag === 'br') continue;
		if (node.getAttribute && node.getAttribute('aria-hidden') === 'true') continue;
		if (node.closest && node.closest('.fl-credit-line, .fl-credit-inline, .flb-credit-line, .fl-free-credit')) continue;
		var ownText = false;
		var childNodes = node.childNodes || [];
		for (var j = 0; j < childNodes.length; j++) {
			if (childNodes[j].nodeType === 3 && String(childNodes[j].nodeValue || '').replace(/\s+/g, '')) { ownText = true; break; }
		}
		if (!ownText) continue;
		var fontSize = 0;
		try { fontSize = parseFloat(window.getComputedStyle(node).fontSize || '0'); } catch (e) { fontSize = 0; }
		if (!fontSize || !isFinite(fontSize)) continue;
		var phoneEquivalent = fontSize * 390 / (format.w || 1080);
		if (!smallestPhonePx || phoneEquivalent < smallestPhonePx) {
			smallestPhonePx = phoneEquivalent;
			smallestText = truncate(cleanText(node.textContent || '', 34), 30);
		}
	}
	if (!smallestPhonePx) return;
	var actualPx = smallestPhonePx * (format.w || 1080) / 390;
	_readabilityInfo = {
		screenPx: Math.round(smallestPhonePx * 10) / 10,
		printPt: Math.round(actualPx * 0.75 * 10) / 10,
		text: smallestText
	};
}
function renderChecks() {
	var box = el('fl-checks');
	var score = el('fl-check-score');
	if (!box) return;
	if (!DB.flyer) {
		box.innerHTML = '<div class="fl-caption-empty">No checks yet.</div>';
		if (score) score.textContent = '';
		return;
	}
	var format = formatById(DB.format);
	var checks = runFlyerChecks(DB.flyer, format);
	var passed = checks.filter(function (check) { return check.level === 'ok'; }).length;
	var issues = checks.length - passed;
	if (score) score.textContent = passed + ' passed' + (issues ? ' · ' + issues + ' to review' : '');
	box.innerHTML = checks.map(function (check) {
		var glyph = check.level === 'ok' ? '✓' : (check.level === 'bad' ? '✕' : '!');
		return '<div class="fl-check is-' + check.level + '"><span class="fl-check-dot" aria-hidden="true">' + glyph + '</span>' +
			'<span class="fl-check-text">' + esc(check.text) + '</span></div>';
	}).join('');
}
function formatMessageHtml(rawText) {
	var text = esc(String(rawText || ''));
	text = text.replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
	text = text.replace(/_([^_\n]+)_/g, '<em>$1</em>');
	text = text.replace(/~([^~\n]+)~/g, '<del>$1</del>');
	return text.replace(/\n/g, '<br>');
}
function renderCaption() {
	var box = el('fl-caption');
	if (!box) return;
	if (!DB.flyer) {
		box.innerHTML = '<span class="fl-caption-empty">No post message yet.</span>';
		return;
	}
	var caption = DB.flyer.caption || '';
	var tags = (DB.flyer.hashtags || []).map(function (tag) { return '#' + tag; }).join(' ');
	if (!caption && !tags) {
		box.innerHTML = '<span class="fl-caption-empty">No post message - ask the AI to add one.</span>';
		return;
	}
	box.innerHTML = (caption ? formatMessageHtml(caption) : '') + (tags ? '<span class="fl-hashtags">' + esc(tags) + '</span>' : '');
}
function chatMessageHtml(message) {
	if (message.role === 'user') {
		return '<div class="fl-msg fl-msg-user"><div class="fl-msg-text">' + esc(message.text) + '</div></div>';
	}
	var classes = 'fl-msg fl-msg-ai';
	if (message.kind === 'build') classes += ' is-build';
	if (message.isError) classes += ' is-error';
	var html = '<div class="' + classes + '">';
	if (message.kind === 'build') {
		var metaBits = [];
		if (message.meta && message.meta.template) metaBits.push(templateById(message.meta.template).name);
		if (message.meta && message.meta.palette) metaBits.push(paletteName(message.meta.palette));
		html += '<div class="fl-msg-build-tag">✦ Flyer updated' + (metaBits.length ? ' · ' + esc(metaBits.join(' · ')) : '') + '</div>';
	}
	html += '<div class="fl-msg-text">' + esc(message.text) + '</div>';
	if (message.suggestions && message.suggestions.length) {
		html += '<div class="fl-msg-chips">' + message.suggestions.map(function (suggestion) {
			return '<button type="button" class="fl-chip" data-suggest="' + escAttr(suggestion) + '" title="Put this instruction in the chat box so you can edit it before sending"><span class="fl-chip-icon" aria-hidden="true">✎</span><span class="fl-chip-text">' + esc(suggestion) + '</span></button>';
		}).join('') + '</div>';
	}
	html += '</div>';
	return html;
}
function renderChat() {
	var box = el('fl-chat-messages');
	if (!box) return;
	var html = '';
	CHAT.messages.forEach(function (message) { html += chatMessageHtml(message); });
	if (_aiBusy) {
		html += '<div class="fl-msg fl-msg-ai fl-thinking" id="fl-thinking"><span class="fl-thinking-dots"><i></i><i></i><i></i></span>' +
			'<span id="fl-thinking-text">' + esc(_aiStageText || 'Designing your flyer…') + '</span></div>';
	}
	box.innerHTML = html;
	renderStarters();
	var scroll = el('fl-chat-scroll');
	if (scroll) scroll.scrollTop = scroll.scrollHeight;
	var status = el('fl-chat-status');
	if (status) {
		if (_aiBusy) status.textContent = _aiStageText || 'Working…';
		else if (_sessionsError) status.textContent = 'Chat history is off (CMS object storage not configured).';
		else status.textContent = '';
	}
}
function renderStarters() {
	var box = el('fl-starters');
	if (!box) return;
	if (CHAT.messages.length) { box.innerHTML = ''; return; }
	var html = '<span class="fl-starters-title">Examples</span>';
	STARTER_PROMPTS.forEach(function (starter, index) {
		html += '<button type="button" class="fl-starter-btn" data-starter="' + index + '" title="' + escAttr(starter.text) + '">' + esc(starter.label) + '</button>';
	});
	box.innerHTML = html;
}
function renderAttachCard() {
	var card = el('fl-attach-card');
	if (!card) return;
	if (!_pendingImage || !_pendingImage.url) { card.style.display = 'none'; return; }
	card.style.display = 'flex';
	var thumb = el('fl-attach-thumb');
	if (thumb) thumb.src = _pendingImage.url;
	var name = el('fl-attach-name');
	if (name) name.textContent = _pendingImage.name || 'Photo';
	var hint = el('fl-attach-hint');
	if (hint) {
		if (_pendingImage.creditRequired && _pendingImage.credit) hint.textContent = _pendingImage.credit;
		else if (_pendingImage.creditRequired === false) hint.textContent = 'No credit line needed';
		else hint.textContent = 'Will be used in the flyer';
	}
}
function updateExportButtons() {
	var hasFlyer = !!DB.flyer;
	['btn-export-pdf', 'btn-export-png', 'btn-download-html', 'btn-copy-html', 'btn-copy-caption'].forEach(function (id) {
		var button = el(id);
		if (button) button.disabled = !hasFlyer || _exportBusy;
	});
}
function setExportBusy(busy) {
	_exportBusy = !!busy;
	updateExportButtons();
}
function updateFitButton() {
	var button = el('btn-fit-format');
	if (!button) return;
	var visible = !!(DB.flyer && DB.flyerFormat && DB.flyerFormat !== DB.format);
	button.style.display = visible ? 'inline-flex' : 'none';
	if (visible) {
		var target = formatById(DB.format);
		button.textContent = 'Fit ' + target.name;
		button.title = 'Ask the AI to adapt the flyer to ' + target.name + ' (' + target.w + ' × ' + target.h + ' px)';
	}
}
function formatWhen(iso) {
	try {
		var date = new Date(iso);
		if (isNaN(date.getTime())) return '';
		return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' ' + date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
	} catch (e) { return ''; }
}

/* ══ Modals and toasts ══ */
function showToast(message, severity) {
	var toast = el('fl-toast');
	if (!toast) return;
	toast.textContent = String(message || '');
	toast.className = 'fl-toast is-' + (severity || 'info');
	toast.style.display = 'block';
	if (_toastTimer) clearTimeout(_toastTimer);
	_toastTimer = setTimeout(function () { toast.style.display = 'none'; }, 3200);
}
function notify(message, severity) { showToast(message, severity); }
function openModal(html) {
	var overlay = el('fl-modal-overlay');
	var modal = el('fl-modal');
	if (!overlay || !modal) return;
	modal.innerHTML = html;
	modal.scrollTop = 0;
	overlay.style.display = 'flex';
}
function closeModal() {
	var overlay = el('fl-modal-overlay');
	if (overlay) overlay.style.display = 'none';
	var modal = el('fl-modal');
	if (modal) modal.innerHTML = '';
	_modalClickHandler = null;
	_sharedModalOpen = false;
	_sharedMemoryDraft = null;
	_sharedModalTab = 'photos';
	_altRenameId = '';
	_designStatus = '';
}
function openBriefModal() {
	var format = formatById(DB.format);
	var brief = buildSystemBrief(format);
	_modalClickHandler = function (target) {
		var act = target.getAttribute('data-modal-act');
		if (act === 'close') { closeModal(); return; }
		if (act === 'copy-brief') { copyText(brief, 'AI brief copied'); return; }
	};
	openModal(
		'<div class="fl-modal-head"><div class="fl-modal-title">AI brief<details class="fl-help"><summary aria-label="About the AI brief" title="About the AI brief">?</summary><div class="fl-help-body">The system prompt sent with every design request, followed by the target format, brand profile, current flyer JSON and your message. Template and palette catalogs are filled in automatically.</div></details></div>' +
		'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="close" aria-label="Close">✕</button></div>' +
		'<pre class="fl-brief-pre" id="fl-brief-text">' + esc(brief) + '</pre>' +
		'<div class="fl-modal-actions">' +
		'<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="copy-brief">Copy</button>' +
		'<button type="button" class="fl-btn fl-btn-primary fl-btn-sm" data-modal-act="close">Close</button></div>'
	);
}
function restoreHistoryEntry(id) {
	var entry = null;
	for (var i = 0; i < DB.history.length; i++) if (DB.history[i].id === id) entry = DB.history[i];
	if (!entry) return;
	DB.flyer = JSON.parse(JSON.stringify(entry.flyer));
	DB.format = entry.format;
	DB.flyerFormat = entry.format;
	DB.activeAlternativeId = '';
	_elementSelection = null;
	closeModal();
	renderAll();
	persist();
	notify('Restored: ' + truncate(entry.flyer.headline, 40), 'success');
}

/* ══ Saved versions and alternatives ══
   Versions are explicit preserved snapshots (name, date, design state) that stay
   until deleted. Alternatives are named designs for the same flyer project:
   the active alternative mirrors DB.flyer, switching saves the current design
   back to its slot first, and "same data" alternatives keep every content
   field while changing only the visual design. */
var SHARED_FLYER_DATA_FIELDS = ['headline', 'subheadline', 'kicker', 'badge', 'highlight', 'points', 'facts', 'offer', 'cta', 'links', 'contact', 'image', 'footer', 'caption', 'hashtags', 'logo'];

function normalizeSavedVersion(raw, fallbackFormat) {
	if (!raw || typeof raw !== 'object') return null;
	var entryFormat = FORMATS.some(function (f) { return f.id === raw.format; }) ? String(raw.format) : (FORMATS.some(function (f) { return f.id === fallbackFormat; }) ? fallbackFormat : 'whatsapp-status');
	var flyer = normalizeFlyerSpec(raw.flyer, entryFormat);
	if (!flyer) return null;
	var flyerFormat = FORMATS.some(function (f) { return f.id === raw.flyerFormat; }) ? String(raw.flyerFormat) : entryFormat;
	return {
		id: cleanText(raw.id, 60) || uid('ver'),
		name: cleanText(raw.name || raw.label, 80) || cleanText(flyer.headline, 60) || 'Saved version',
		at: cleanText(raw.at, 40) || nowIso(),
		by: {
			userId: cleanText(raw.by && raw.by.userId, 80),
			userName: cleanText(raw.by && raw.by.userName, 80)
		},
		format: entryFormat,
		flyerFormat: flyerFormat,
		designMode: raw.designMode === 'free' ? 'free' : 'json',
		styleChoice: TEMPLATE_IDS.indexOf(String(raw.styleChoice || '')) > -1 ? String(raw.styleChoice) : '',
		paletteChoice: PALETTE_IDS.indexOf(String(raw.paletteChoice || '')) > -1 ? String(raw.paletteChoice) : '',
		flyer: flyer
	};
}
function normalizeSavedVersions(raw, fallbackFormat) {
	var out = [];
	var seenIds = {};
	(Array.isArray(raw) ? raw : []).forEach(function (item) {
		var entry = normalizeSavedVersion(item, fallbackFormat);
		if (!entry) return;
		if (seenIds[entry.id]) entry.id = uid('ver');
		seenIds[entry.id] = true;
		out.push(entry);
	});
	return out.slice(0, SAVED_VERSION_MAX);
}
function normalizeAlternativeEntry(raw, fallbackFormat, fallbackName) {
	if (!raw || typeof raw !== 'object') return null;
	var entryFormat = FORMATS.some(function (f) { return f.id === raw.format; }) ? String(raw.format) : (FORMATS.some(function (f) { return f.id === fallbackFormat; }) ? fallbackFormat : 'whatsapp-status');
	var flyer = normalizeFlyerSpec(raw.flyer, entryFormat);
	if (!flyer) return null;
	var flyerFormat = FORMATS.some(function (f) { return f.id === raw.flyerFormat; }) ? String(raw.flyerFormat) : entryFormat;
	var allowedSources = ['current', 'ai', 'copy', 'version'];
	var source = allowedSources.indexOf(String(raw.source || '')) > -1 ? String(raw.source) : 'copy';
	var createdAt = cleanText(raw.createdAt, 40) || nowIso();
	var updatedAt = cleanText(raw.updatedAt, 40) || createdAt;
	return {
		id: cleanText(raw.id, 60) || uid('alt'),
		name: cleanText(raw.name, 60) || cleanText(fallbackName, 60) || cleanText(flyer.headline, 60) || 'Alternative',
		createdAt: createdAt,
		updatedAt: updatedAt,
		source: source,
		format: entryFormat,
		flyerFormat: flyerFormat,
		designMode: raw.designMode === 'free' ? 'free' : 'json',
		styleChoice: TEMPLATE_IDS.indexOf(String(raw.styleChoice || '')) > -1 ? String(raw.styleChoice) : '',
		paletteChoice: PALETTE_IDS.indexOf(String(raw.paletteChoice || '')) > -1 ? String(raw.paletteChoice) : '',
		flyer: flyer
	};
}
function normalizeAlternatives(raw, fallbackFormat) {
	var out = [];
	var seenIds = {};
	(Array.isArray(raw) ? raw : []).forEach(function (item, index) {
		var entry = normalizeAlternativeEntry(item, fallbackFormat, 'Alternative ' + (index + 1));
		if (!entry) return;
		if (seenIds[entry.id]) entry.id = uid('alt');
		seenIds[entry.id] = true;
		out.push(entry);
	});
	return out.slice(0, ALTERNATIVE_MAX);
}
function currentDesignSnapshot() {
	if (!DB.flyer) return null;
	return {
		format: DB.format,
		flyerFormat: DB.flyerFormat || DB.format,
		designMode: DB.designMode === 'free' ? 'free' : 'json',
		styleChoice: DB.styleChoice || '',
		paletteChoice: DB.paletteChoice || '',
		flyer: cloneSharedValue(DB.flyer)
	};
}
function applyDesignSnapshot(snapshot) {
	if (!snapshot || !snapshot.flyer) return false;
	var formatId = FORMATS.some(function (f) { return f.id === snapshot.format; }) ? String(snapshot.format) : DB.format;
	var normalized = normalizeFlyerSpec(snapshot.flyer, formatId);
	if (!normalized) return false;
	DB.format = formatId;
	DB.flyerFormat = FORMATS.some(function (f) { return f.id === snapshot.flyerFormat; }) ? String(snapshot.flyerFormat) : formatId;
	DB.designMode = (snapshot.designMode === 'free' && normalized.freeDesign) ? 'free' : 'json';
	DB.styleChoice = TEMPLATE_IDS.indexOf(String(snapshot.styleChoice || '')) > -1 ? String(snapshot.styleChoice) : '';
	DB.paletteChoice = PALETTE_IDS.indexOf(String(snapshot.paletteChoice || '')) > -1 ? String(snapshot.paletteChoice) : '';
	DB.flyer = normalized;
	_pendingImage = null;
	_elementSelection = null;
	resetChatPlaceholder();
	return true;
}
function activeAlternative() {
	if (!DB.activeAlternativeId) return null;
	for (var i = 0; i < DB.alternatives.length; i++) if (DB.alternatives[i].id === DB.activeAlternativeId) return DB.alternatives[i];
	return null;
}
function syncActiveAlternative() {
	var alt = activeAlternative();
	if (!alt) return;
	var state = currentDesignSnapshot();
	if (!state) return;
	var previousKey = [alt.format, alt.flyerFormat, alt.designMode, alt.styleChoice, alt.paletteChoice, JSON.stringify(alt.flyer)].join('|');
	var nextKey = [state.format, state.flyerFormat, state.designMode, state.styleChoice, state.paletteChoice, JSON.stringify(state.flyer)].join('|');
	if (previousKey === nextKey) return;
	alt.format = state.format;
	alt.flyerFormat = state.flyerFormat;
	alt.designMode = state.designMode;
	alt.styleChoice = state.styleChoice;
	alt.paletteChoice = state.paletteChoice;
	alt.flyer = state.flyer;
	alt.updatedAt = nowIso();
}
function renderDesignCounts() {
	var versionsCount = el('fl-history-count');
	if (versionsCount) versionsCount.textContent = String(DB.savedVersions.length);
	var alternativesCount = el('fl-alternatives-count');
	if (alternativesCount) alternativesCount.textContent = String(DB.alternatives.length);
}
function findSavedVersion(id) {
	for (var i = 0; i < DB.savedVersions.length; i++) if (DB.savedVersions[i].id === id) return DB.savedVersions[i];
	return null;
}
function findAlternative(id) {
	for (var i = 0; i < DB.alternatives.length; i++) if (DB.alternatives[i].id === id) return DB.alternatives[i];
	return null;
}
function alternativeNameForNew(rawName, fallbackLabel) {
	var name = cleanText(rawName, 60);
	if (name) return name;
	var number = DB.alternatives.length + 1;
	return (fallbackLabel || 'Alternative') + ' ' + number;
}
function ensureCurrentDesignAsAlternative(name) {
	var active = activeAlternative();
	if (active) { syncActiveAlternative(); return active; }
	if (!DB.flyer) return null;
	var state = currentDesignSnapshot();
	if (!state) return null;
	var altName = cleanText(name, 60) || 'Main design';
	var alt = normalizeAlternativeEntry({
		id: uid('alt'),
		name: altName,
		createdAt: nowIso(),
		updatedAt: nowIso(),
		source: 'current',
		format: state.format,
		flyerFormat: state.flyerFormat,
		designMode: state.designMode,
		styleChoice: state.styleChoice,
		paletteChoice: state.paletteChoice,
		flyer: state.flyer
	}, state.format, altName);
	if (!alt) return null;
	DB.alternatives.unshift(alt);
	if (DB.alternatives.length > ALTERNATIVE_MAX) DB.alternatives = DB.alternatives.slice(0, ALTERNATIVE_MAX);
	DB.activeAlternativeId = alt.id;
	renderDesignCounts();
	return alt;
}
function copySharedFlyerDataFields(sourceSpec, targetSpec) {
	if (!sourceSpec || !targetSpec) return targetSpec;
	SHARED_FLYER_DATA_FIELDS.forEach(function (field) {
		if (sourceSpec[field] === undefined) delete targetSpec[field];
		else targetSpec[field] = cloneSharedValue(sourceSpec[field]);
	});
	return targetSpec;
}
function buildAlternativePromptBlock(alternative) {
	if (!alternative) return '';
	var dataMode = alternative.dataMode === 'adjust' ? 'adjust' : 'same';
	var lines = [];
	lines.push('=== ALTERNATIVE DESIGN REQUEST ===');
	lines.push('Create a new ALTERNATIVE flyer design saved beside the current design. It must look visibly different from the CURRENT FLYER (different template or block composition, layout, hierarchy, typography feel and/or palette) while still fitting the same subject and target format.');
	lines.push('Alternative name: ' + (cleanText(alternative.name, 60) || 'Alternative'));
	if (dataMode === 'same') {
		lines.push('Data rule: SAME DATA. Keep every content field and sentence exactly identical to the CURRENT FLYER: headline, subheadline, kicker, badge, highlight, points, facts, offer, cta, links, contact, image, logo, footer, caption and hashtags. Change ONLY the visual design.');
		if (alternative.instructions) lines.push('Design direction from the user: ' + cleanText(alternative.instructions, 500));
	} else {
		lines.push('Data rule: SMALL DATA CHANGES ALLOWED. Keep the same core subject, offer and contact details, but apply the data edits the user asked for; do not invent new facts.');
		if (alternative.instructions) lines.push('Content / design direction from the user: ' + cleanText(alternative.instructions, 500));
	}
	lines.push('If a REFERENCE DESIGN TEMPLATE is set, stay in its visual family while changing layout, composition or palette enough to make this a clearly distinct alternative.');
	lines.push('Return a complete flyer spec as a normal build response (action build). Do not return chat or clarify.');
	return lines.join('\n');
}

function saveCurrentVersion(name) {
	if (!canEditNow()) { notify('Read-only mode - versions cannot be saved.', 'warning'); return null; }
	if (!DB.flyer) { notify('Design a flyer before saving a version.', 'info'); return null; }
	var state = currentDesignSnapshot();
	if (!state) return null;
	var explicitName = cleanText(name, 80);
	var number = DB.savedVersions.length + 1;
	var entry = normalizeSavedVersion({
		id: uid('ver'),
		name: explicitName || ((cleanText(state.flyer.headline, 48) || 'Flyer') + ' v' + number),
		at: nowIso(),
		by: currentUserSnapshot(),
		format: state.format,
		flyerFormat: state.flyerFormat,
		designMode: state.designMode,
		styleChoice: state.styleChoice,
		paletteChoice: state.paletteChoice,
		flyer: state.flyer
	}, state.format);
	if (!entry) return null;
	DB.savedVersions.unshift(entry);
	if (DB.savedVersions.length > SAVED_VERSION_MAX) DB.savedVersions = DB.savedVersions.slice(0, SAVED_VERSION_MAX);
	renderDesignCounts();
	persist();
	notify('Version saved: ' + truncate(entry.name, 40), 'success');
	return entry;
}
function restoreSavedVersion(id) {
	if (!canEditNow()) { notify('Read-only mode - versions cannot be restored.', 'warning'); return; }
	var entry = findSavedVersion(id);
	if (!entry) return;
	if (DB.flyer && !flyerAlreadyInHistory(DB.flyer)) pushHistoryEntry(DB.flyer, DB.flyerFormat || DB.format, DB.flyer.headline);
	syncActiveAlternative();
	if (!applyDesignSnapshot(entry)) { notify('This saved version could not be loaded.', 'error'); return; }
	DB.activeAlternativeId = '';
	closeModal();
	renderAll();
	persist();
	notify('Restored version: ' + truncate(entry.name, 40), 'success');
}
function deleteSavedVersion(id) {
	if (!canEditNow()) { notify('Read-only mode - versions cannot be deleted.', 'warning'); return; }
	var entry = findSavedVersion(id);
	if (!entry) return;
	confirmDialog('Delete saved version?', 'Delete "' + entry.name + '"? This cannot be undone.', 'Delete version', function () {
		DB.savedVersions = DB.savedVersions.filter(function (item) { return item.id !== id; });
		renderDesignCounts();
		persist();
		openDesignsModal('versions');
		notify('Version deleted.', 'info');
	});
}
function useSavedVersionAsAlternative(id) {
	if (!canEditNow()) { notify('Read-only mode - alternatives cannot be changed.', 'warning'); return; }
	var version = findSavedVersion(id);
	if (!version) return;
	syncActiveAlternative();
	ensureCurrentDesignAsAlternative('Main design');
	var alt = normalizeAlternativeEntry({
		id: uid('alt'),
		name: version.name || 'From saved version',
		createdAt: nowIso(),
		updatedAt: nowIso(),
		source: 'version',
		format: version.format,
		flyerFormat: version.flyerFormat,
		designMode: version.designMode,
		styleChoice: version.styleChoice,
		paletteChoice: version.paletteChoice,
		flyer: cloneSharedValue(version.flyer)
	}, version.format, version.name);
	if (!alt) return;
	DB.alternatives.unshift(alt);
	if (DB.alternatives.length > ALTERNATIVE_MAX) DB.alternatives = DB.alternatives.slice(0, ALTERNATIVE_MAX);
	DB.activeAlternativeId = alt.id;
	applyDesignSnapshot(alt);
	renderAll();
	persist();
	openDesignsModal('alternatives');
	notify('Opened as alternative: ' + truncate(alt.name, 40), 'success');
}
function duplicateCurrentAlternative(name) {
	if (!canEditNow()) { notify('Read-only mode - alternatives cannot be changed.', 'warning'); return null; }
	if (!DB.flyer) { notify('Design a flyer before saving an alternative.', 'info'); return null; }
	syncActiveAlternative();
	var hadActive = !!activeAlternative();
	if (!hadActive) {
		ensureCurrentDesignAsAlternative('Main design');
		hadActive = true;
	}
	var state = currentDesignSnapshot();
	if (!state) return null;
	var altName = cleanText(name, 60);
	if (!altName) {
		var active = activeAlternative();
		altName = active ? ('Copy of ' + active.name) : alternativeNameForNew('', 'Alternative');
		if (altName.length > 60) altName = altName.slice(0, 60).trim();
		if (!name && DB.alternatives.length > 1) altName = alternativeNameForNew('', 'Alternative');
	}
	var alt = normalizeAlternativeEntry({
		id: uid('alt'),
		name: altName,
		createdAt: nowIso(),
		updatedAt: nowIso(),
		source: 'copy',
		format: state.format,
		flyerFormat: state.flyerFormat,
		designMode: state.designMode,
		styleChoice: state.styleChoice,
		paletteChoice: state.paletteChoice,
		flyer: cloneSharedValue(state.flyer)
	}, state.format, altName);
	if (!alt) return null;
	DB.alternatives.unshift(alt);
	if (DB.alternatives.length > ALTERNATIVE_MAX) DB.alternatives = DB.alternatives.slice(0, ALTERNATIVE_MAX);
	DB.activeAlternativeId = alt.id;
	applyDesignSnapshot(alt);
	renderAll();
	persist();
	notify('Alternative saved: ' + truncate(alt.name, 40), 'success');
	return alt;
}
function createAlternativeWithAi(options) {
	if (!canEditNow()) { notify('Read-only mode - alternatives cannot be created.', 'warning'); return; }
	if (_aiBusy) { notify('The AI is still designing - wait a moment.', 'info'); return; }
	if (!DB.flyer) { notify('Create a flyer first, then build an alternative from it.', 'info'); return; }
	var config = options || {};
	var altName = alternativeNameForNew(config.name, 'Alternative');
	var dataMode = config.dataMode === 'adjust' ? 'adjust' : 'same';
	var instructions = cleanText(config.instructions, 500);
	var sourceState = currentDesignSnapshot();
	if (!sourceState) return;
	syncActiveAlternative();
	ensureCurrentDesignAsAlternative('Main design');
	var userMessage = 'Create an alternative design named "' + altName + '"' + (instructions ? ': ' + instructions : '.');
	appendUserMessage(userMessage);
	renderChat();
	saveCurrentSession();
	var prompt = buildAiPrompt(userMessage, { alternative: { name: altName, dataMode: dataMode, instructions: instructions } });
	setAiBusy(true, 'Designing alternative "' + altName + '"...');
	callFlyerAi(prompt, function (err, responseText) {
		setAiBusy(false);
		if (err && !responseText) {
			appendAiMessage({ text: 'The AI request failed: ' + err, kind: 'error', isError: true, suggestions: [] });
			renderChat();
			saveCurrentSession();
			persist();
			lockUI(_readOnly);
			return;
		}
		var result = interpretAiResponse(responseText, sourceState.format);
		if (result.action !== 'build' || !result.spec) {
			appendAiMessage({
				text: result.reply || 'The AI could not create the alternative. Try a clearer direction.',
				kind: result.action === 'clarify' ? 'clarify' : 'chat',
				suggestions: result.suggestions || []
			});
			renderChat();
			saveCurrentSession();
			persist();
			lockUI(_readOnly);
			return;
		}
		var spec = result.spec;
		if (dataMode === 'same') copySharedFlyerDataFields(sourceState.flyer, spec);
		spec = normalizeFlyerSpec(spec, sourceState.format);
		if (!spec) {
			notify('The AI returned an invalid alternative design.', 'error');
			renderAll();
			persist();
			return;
		}
		var newAlt = normalizeAlternativeEntry({
			id: uid('alt'),
			name: altName,
			createdAt: nowIso(),
			updatedAt: nowIso(),
			source: 'ai',
			format: sourceState.format,
			flyerFormat: sourceState.format,
			designMode: sourceState.designMode,
			styleChoice: '',
			paletteChoice: '',
			flyer: spec
		}, sourceState.format, altName);
		if (!newAlt) return;
		DB.alternatives.unshift(newAlt);
		if (DB.alternatives.length > ALTERNATIVE_MAX) DB.alternatives = DB.alternatives.slice(0, ALTERNATIVE_MAX);
		DB.activeAlternativeId = newAlt.id;
		applyDesignSnapshot(newAlt);
		pushHistoryEntry(DB.flyer, DB.format, altName);
		appendAiMessage({
			text: result.summary || ('Created alternative "' + altName + '".'),
			kind: 'build',
			suggestions: (result.suggestions && result.suggestions.length) ? result.suggestions : ['Make this alternative bolder', 'Try another layout for this alternative'],
			meta: { template: DB.flyer.template, palette: DB.flyer.palette }
		});
		renderAll();
		saveCurrentSession();
		persist();
		notify('Alternative created: ' + truncate(altName, 40), 'success');
	});
}
function selectAlternative(id) {
	if (!canEditNow()) { notify('Read-only mode - alternatives cannot be changed.', 'warning'); return; }
	var target = findAlternative(id);
	if (!target) return;
	if (DB.activeAlternativeId === id) { closeModal(); notify('Already using "' + truncate(target.name, 40) + '".', 'info'); return; }
	syncActiveAlternative();
	if (!DB.activeAlternativeId && DB.flyer) ensureCurrentDesignAsAlternative('Main design');
	target = findAlternative(id);
	if (!target) return;
	DB.activeAlternativeId = target.id;
	applyDesignSnapshot(target);
	closeModal();
	renderAll();
	persist();
	notify('Using alternative: ' + truncate(target.name, 40), 'success');
}
function renameAlternative(id, name) {
	if (!canEditNow()) { notify('Read-only mode - alternatives cannot be changed.', 'warning'); return false; }
	var alt = findAlternative(id);
	var nextName = cleanText(name, 60);
	if (!alt || !nextName) { notify('Type a name for the alternative.', 'info'); return false; }
	alt.name = nextName;
	alt.updatedAt = nowIso();
	persist();
	return true;
}
function deleteAlternative(id) {
	if (!canEditNow()) { notify('Read-only mode - alternatives cannot be deleted.', 'warning'); return; }
	var alt = findAlternative(id);
	if (!alt) return;
	confirmDialog('Delete alternative?', 'Delete "' + alt.name + '"? The flyer currently on the canvas stays as the working design.', 'Delete alternative', function () {
		var wasActive = DB.activeAlternativeId === id;
		DB.alternatives = DB.alternatives.filter(function (item) { return item.id !== id; });
		if (wasActive) DB.activeAlternativeId = '';
		renderDesignCounts();
		renderAll();
		persist();
		openDesignsModal('alternatives');
		notify('Alternative deleted.', 'info');
	});
}

/* ── Versions & alternatives modal ── */
function designStateMetaText(entry) {
	var bits = [];
	if (!entry) return '';
	var flyer = entry.flyer || {};
	bits.push(formatById(entry.format).name);
	if (flyer.blocks && flyer.blocks.length) bits.push('custom layout (' + flyer.blocks.length + ' blocks)');
	else bits.push(templateById(flyer.template).name);
	bits.push(paletteName(flyer.palette));
	var when = formatWhen(entry.at || entry.updatedAt || entry.createdAt || '');
	if (when) bits.push(when);
	return bits.join(' · ');
}
function renderVersionRowHtml(entry, compact) {
	var html = '<div class="fl-history-item fl-version-item">' +
		'<div class="fl-history-info">' +
		'<div class="fl-history-headline">' + esc(entry.name) + '</div>' +
		'<div class="fl-history-meta">' + esc(entry.flyer.headline) + ' · ' + esc(designStateMetaText(entry)) + '</div>' +
		'</div>' +
		'<div class="fl-design-row-actions">' +
		(compact
			? '<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="version-as-alternative" data-version-id="' + escAttr(entry.id) + '">Use as alternative</button>'
			: '<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="version-as-alternative" data-version-id="' + escAttr(entry.id) + '">Use as alternative</button>' +
				'<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="restore-version" data-version-id="' + escAttr(entry.id) + '">Restore</button>' +
				'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="delete-version" data-version-id="' + escAttr(entry.id) + '">Delete</button>') +
		'</div>' +
		'</div>';
	return html;
}
function renderAutoHistoryRowHtml(entry, index) {
	var isCurrent = index === 0 && DB.flyer && JSON.stringify(entry.flyer) === JSON.stringify(DB.flyer);
	return '<div class="fl-history-item' + (isCurrent ? ' is-current' : '') + '">' +
		'<div class="fl-history-info">' +
		'<div class="fl-history-headline">' + esc(entry.flyer.headline) + '</div>' +
		'<div class="fl-history-meta">' + esc(formatById(entry.format).name) + ' · ' + esc(templateById(entry.flyer.template).name) + ' · ' + esc(paletteName(entry.flyer.palette)) + ' · ' + esc(formatWhen(entry.at)) + '</div>' +
		'</div>' +
		(isCurrent ? '<span class="fl-history-badge">Current</span>' :
			'<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="restore-history" data-history-id="' + escAttr(entry.id) + '">Restore</button>') +
		'</div>';
}
function renderAlternativeRowHtml(alt) {
	var isActive = alt.id === DB.activeAlternativeId;
	var html = '<div class="fl-history-item fl-alt-item' + (isActive ? ' is-current' : '') + '" data-alt-row="' + escAttr(alt.id) + '">' +
		'<div class="fl-history-info">' +
		'<div class="fl-history-headline">' + esc(alt.name) + (isActive ? ' <span class="fl-history-badge">Active</span>' : '') + '</div>' +
		'<div class="fl-history-meta">' + esc(alt.flyer.headline) + ' · ' + esc(designStateMetaText(alt)) + '</div>' +
		'</div>';
	if (_altRenameId === alt.id) {
		html += '<div class="fl-design-rename-row">' +
			'<input class="fl-design-input" id="alt-rename-input" type="text" maxlength="60" value="' + escAttr(alt.name) + '" aria-label="Alternative name">' +
			'<button type="button" class="fl-btn fl-btn-primary fl-btn-sm" data-modal-act="alt-rename-save" data-alt-id="' + escAttr(alt.id) + '">Save</button>' +
			'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="alt-rename-cancel">Cancel</button>' +
			'</div>';
	} else {
		html += '<div class="fl-design-row-actions">' +
			(isActive ? '<span class="fl-history-badge">Current design</span>' :
				'<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="alt-select" data-alt-id="' + escAttr(alt.id) + '">Use</button>') +
			'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="alt-rename" data-alt-id="' + escAttr(alt.id) + '">Rename</button>' +
			'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="alt-delete" data-alt-id="' + escAttr(alt.id) + '">Delete</button>' +
			'</div>';
	}
	html += '</div>';
	return html;
}
function renderVersionsTabHtml() {
	var hasFlyer = !!DB.flyer;
	var html = '';
	if (_designStatus) html += '<p class="fl-design-status" role="status">' + esc(_designStatus) + '</p>';
	html += '<div class="fl-design-card fl-design-create">' +
		'<div class="fl-design-card-title">Save current design as a version</div>' +
		'<p class="fl-modal-sub">A saved version is preserved until you delete it. Restore it any time, or open it as an alternative. Keeps up to ' + SAVED_VERSION_MAX + ' saved versions.</p>' +
		'<div class="fl-design-form-row">' +
		'<input class="fl-design-input" id="ver-name" type="text" maxlength="80" placeholder="Version name (optional, e.g. Before price change)" aria-label="Version name"' + (hasFlyer ? '' : ' disabled') + '>' +
		'<button type="button" class="fl-btn fl-btn-primary fl-btn-sm" data-modal-act="save-version"' + (hasFlyer && canEditNow() ? '' : ' disabled') + '>Save version</button>' +
		'</div>' +
		(hasFlyer ? '' : '<p class="fl-design-hint">Design a flyer first, then save it here.</p>') +
		'</div>';
	html += '<div class="fl-design-section-title">Saved versions <span class="fl-count">' + DB.savedVersions.length + '</span></div>';
	if (!DB.savedVersions.length) {
		html += '<p class="fl-confirm-text">No saved versions yet. Use Save version above to preserve the current design.</p>';
	} else {
		html += '<div class="fl-history-list">' + DB.savedVersions.map(function (entry) { return renderVersionRowHtml(entry, false); }).join('') + '</div>';
	}
	html += '<details class="fl-auto-history"' + (DB.history.length ? ' open' : '') + '>' +
		'<summary>Recent auto-saves (' + DB.history.length + ') - automatic undo snapshots</summary>';
	if (!DB.history.length) html += '<p class="fl-confirm-text">No auto-saves yet.</p>';
	else html += '<div class="fl-history-list">' + DB.history.map(renderAutoHistoryRowHtml).join('') + '</div>';
	html += '</details>';
	return html;
}
function renderAlternativesTabHtml() {
	var hasFlyer = !!DB.flyer;
	var active = activeAlternative();
	var html = '';
	if (_designStatus) html += '<p class="fl-design-status" role="status">' + esc(_designStatus) + '</p>';
	html += '<div class="fl-design-active"><span class="fl-design-active-label">On the canvas now</span>' +
		(active
			? '<strong>' + esc(active.name) + '</strong> <span class="fl-history-badge">Active alternative</span>'
			: '<strong>Working design</strong> <span class="fl-history-badge">' + (hasFlyer ? 'Not saved as alternative yet' : 'No flyer yet') + '</span>') +
		'</div>';
	html += '<div class="fl-design-section-title">Alternatives <span class="fl-count">' + DB.alternatives.length + '</span></div>';
	if (!DB.alternatives.length) {
		html += '<p class="fl-confirm-text">No alternatives yet. Create one below with the AI or save a copy of the current design.</p>';
	} else {
		html += '<p class="fl-modal-sub">Select any alternative to put it on the canvas. The current design is updated in its own alternative first, so nothing is lost.</p>';
		html += '<div class="fl-history-list">' + DB.alternatives.map(renderAlternativeRowHtml).join('') + '</div>';
	}
	html += '<div class="fl-design-card fl-design-create">' +
		'<div class="fl-design-card-title">Create another design as an alternative</div>' +
		'<p class="fl-modal-sub">Starts from the current design. Same data keeps every sentence, fact, offer and contact detail and changes only the visual design. Allow a little data change lets the direction below also adjust the content.</p>' +
		'<label class="fl-design-label" for="alt-name">Alternative name</label>' +
		'<input class="fl-design-input" id="alt-name" type="text" maxlength="60" placeholder="e.g. Bold price version" aria-label="Alternative name">' +
		'<label class="fl-design-label" for="alt-data-mode">Data rule</label>' +
		'<select class="fl-design-select" id="alt-data-mode" aria-label="Alternative data rule">' +
		'<option value="same">Same data - change only the design</option>' +
		'<option value="adjust">Allow a little data change</option>' +
		'</select>' +
		'<label class="fl-design-label" for="alt-instructions">Direction for the AI (optional)</label>' +
		'<textarea class="fl-design-textarea" id="alt-instructions" rows="2" maxlength="500" placeholder="e.g. Stronger contrast, ticket style, bigger price, update the offer to $89"></textarea>' +
		'<div class="fl-design-actions">' +
		'<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="alt-duplicate"' + (hasFlyer && canEditNow() ? '' : ' disabled') + '>Save a copy only</button>' +
		'<button type="button" class="fl-btn fl-btn-primary fl-btn-sm" data-modal-act="alt-create-ai"' + (hasFlyer && canEditNow() ? '' : ' disabled') + '>Create with AI</button>' +
		'</div>' +
		(hasFlyer ? '' : '<p class="fl-design-hint">Design a flyer first, then build alternatives from it.</p>') +
		'</div>';
	if (DB.savedVersions.length) {
		html += '<div class="fl-design-section-title">Saved versions you can open as an alternative</div>' +
			'<div class="fl-history-list">' + DB.savedVersions.map(function (entry) { return renderVersionRowHtml(entry, true); }).join('') + '</div>';
	}
	return html;
}
function renderDesignsModal() {
	var tab = _designsModalTab === 'alternatives' ? 'alternatives' : 'versions';
	function tabHtml(tabId, label, count) {
		var active = tab === tabId;
		return '<button type="button" class="fl-design-tab' + (active ? ' active' : '') + '" data-modal-act="design-tab" data-tab="' + tabId + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '">' + label + ' <span class="fl-count">' + count + '</span></button>';
	}
	var html = '<div class="fl-modal-head"><div class="fl-modal-title">Versions &amp; alternatives</div>' +
		'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="close" aria-label="Close">✕</button></div>' +
		'<div class="fl-design-tabs" role="tablist">' +
		tabHtml('versions', 'Versions', DB.savedVersions.length) +
		tabHtml('alternatives', 'Alternatives', DB.alternatives.length) +
		'</div>' +
		'<div class="fl-design-body">' + (tab === 'alternatives' ? renderAlternativesTabHtml() : renderVersionsTabHtml()) + '</div>' +
		'<div class="fl-modal-actions"><button type="button" class="fl-btn fl-btn-primary fl-btn-sm" data-modal-act="close">Close</button></div>';
	openModal(html);
}
function handleDesignsModalClick(target) {
	var act = target.getAttribute('data-modal-act');
	if (!act) return;
	if (act === 'close') { closeModal(); return; }
	if (act === 'design-tab') {
		_designsModalTab = target.getAttribute('data-tab') === 'alternatives' ? 'alternatives' : 'versions';
		_altRenameId = '';
		_designStatus = '';
		renderDesignsModal();
		return;
	}
	if (act === 'save-version') {
		var versionNameInput = el('ver-name');
		var saved = saveCurrentVersion(versionNameInput ? versionNameInput.value : '');
		if (saved) {
			_designStatus = 'Saved version "' + saved.name + '".';
			renderDesignsModal();
		}
		return;
	}
	if (act === 'restore-version') { restoreSavedVersion(target.getAttribute('data-version-id')); return; }
	if (act === 'delete-version') { deleteSavedVersion(target.getAttribute('data-version-id')); return; }
	if (act === 'version-as-alternative') { useSavedVersionAsAlternative(target.getAttribute('data-version-id')); return; }
	if (act === 'restore-history') { restoreHistoryEntry(target.getAttribute('data-history-id')); return; }
	if (act === 'alt-select') { selectAlternative(target.getAttribute('data-alt-id')); return; }
	if (act === 'alt-delete') { deleteAlternative(target.getAttribute('data-alt-id')); return; }
	if (act === 'alt-rename') {
		_altRenameId = target.getAttribute('data-alt-id') || '';
		renderDesignsModal();
		return;
	}
	if (act === 'alt-rename-cancel') {
		_altRenameId = '';
		renderDesignsModal();
		return;
	}
	if (act === 'alt-rename-save') {
		var renameInput = el('alt-rename-input');
		if (renameAlternative(target.getAttribute('data-alt-id'), renameInput ? renameInput.value : '')) {
			_altRenameId = '';
			_designStatus = 'Alternative renamed.';
			renderDesignsModal();
		}
		return;
	}
	if (act === 'alt-duplicate') {
		var copyNameInput = el('alt-name');
		var duplicated = duplicateCurrentAlternative(copyNameInput ? copyNameInput.value : '');
		if (duplicated) {
			_designsModalTab = 'alternatives';
			_designStatus = 'Saved alternative "' + duplicated.name + '".';
			renderDesignsModal();
		}
		return;
	}
	if (act === 'alt-create-ai') {
		var altNameInput = el('alt-name');
		var altInstructionsInput = el('alt-instructions');
		var altModeSelect = el('alt-data-mode');
		var altOptions = {
			name: altNameInput ? altNameInput.value : '',
			instructions: altInstructionsInput ? altInstructionsInput.value : '',
			dataMode: altModeSelect ? altModeSelect.value : 'same'
		};
		closeModal();
		createAlternativeWithAi(altOptions);
		return;
	}
}
function openDesignsModal(tab) {
	_designsModalTab = tab === 'alternatives' ? 'alternatives' : 'versions';
	_altRenameId = '';
	_designStatus = '';
	_modalClickHandler = function (target) { handleDesignsModalClick(target); };
	renderDesignsModal();
}

/* ══ Shared photos and memory modal (CMS-managed scope) ══ */
function folderHelpDetailsHtml(helpLabel, bodyHtml) {
	return '<details class="fl-help fl-help-block"><summary aria-label="' + escAttr(helpLabel) + '" title="' + escAttr(helpLabel) + '">?</summary>' +
		'<div class="fl-help-body">' + bodyHtml + '</div></details>';
}
function renderSharedScopeIndicator() {
	var countBadge = el('fl-shared-count');
	var button = el('btn-open-shared');
	var imageCount = sharedScopeImages().length;
	var flyerCount = (_sharedScope.flyers || []).length;
	if (countBadge) countBadge.textContent = String(imageCount);
	if (button) {
		var scopeName = shareScopeParam();
		if (sharedScopeActive()) {
			button.title = 'Shared by the CMS (' + scopeName + ' scope) - ' + imageCount + ' photo' + (imageCount === 1 ? '' : 's') + ', ' + flyerCount + ' flyer' + (flyerCount === 1 ? '' : 's') + ' remembered';
		} else if (sharedScopeUnavailable()) {
			button.title = 'CMS shared-data API not available - memory and photos stay in this record';
		} else {
			button.title = 'Sharing is off - memory and photos stay in this record';
		}
	}
}
function sharedScopeHelpHtml() {
	var scopeName = shareScopeParam();
	if (sharedScopeActive()) {
		return '<p><strong>Managed by the CMS:</strong> every object in the same <strong>' + esc(scopeName) + '</strong> reads and writes the same shared memory, photo list and previous flyers through <code>tool.requestSharedData</code>. No helper object types and no <code>allowedObjectTypes</code> entries are needed for sharing.</p>';
	}
	if (sharedScopeUnavailable()) {
		return '<p><strong>CMS shared data is not available on this field yet.</strong> The tool calls <code>tool.requestSharedData</code> (actions get/update, scope folder or application, namespace <code>ai-flyer-builder</code>). Until the CMS implements the generic scope-sharing API defined in <code>CMS-REQUEST--object-scope-sharing.txt</code>, memory and photos stay in this record only. Do not create helper object types for sharing.</p>';
	}
	return '<p>Shared scope is turned off (<code>shareScope=none</code>). Memory and photos are stored in this record only. Set <code>shareScope</code> to <code>folder</code> or <code>application</code> to let the CMS share them between objects.</p>';
}
function sharedScopeAccessErrorHtml(label, errorText) {
	return '<div class="fl-folder-error"><span>' + esc(label) + ': ' + esc(truncate(String(errorText || 'unknown error'), 180)) + '</span>' +
		folderHelpDetailsHtml('Shared scope setup', sharedScopeHelpHtml()) + '</div>';
}
function sharedScopeSyncStatusHtml() {
	var failed = [];
	if (_sharedScope.errors.memory) failed.push('memory');
	if (_sharedScope.errors.media) failed.push('photos');
	if (!failed.length) return '';
	return '<div class="fl-folder-error"><span>Shared data sync failed: ' + esc(failed.join(', ')) + '. Other objects will not see those changes until this is fixed.</span>' +
		folderHelpDetailsHtml('Shared scope setup', sharedScopeHelpHtml()) + '</div>';
}
function sharedScopeTabsHtml() {
	function tab(tabId, label, count) {
		var active = _sharedModalTab === tabId;
		return '<button type="button" class="fl-folder-tab' + (active ? ' active' : '') + '" data-modal-act="folder-tab" data-tab="' + tabId + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '">' + label +
			(typeof count === 'number' ? ' <span class="fl-count">' + count + '</span>' : '') + '</button>';
	}
	return '<div class="fl-folder-tabs" role="tablist">' +
		tab('photos', 'Photos', sharedScopeImages().length) +
		tab('flyers', 'Flyers', (_sharedScope.flyers || []).length) +
		tab('memory', 'Memory') +
		'</div>';
}
function sharedScopeStatusLineHtml() {
	if (sharedScopeActive()) return '';
	var label = sharedScopeUnavailable()
		? 'CMS shared-data API not available - memory and photos stay in this record'
		: 'Sharing off - memory and photos stay in this record';
	return '<div class="fl-folder-statusline"><span>' + esc(label) + '</span>' +
		folderHelpDetailsHtml('Shared scope setup', sharedScopeHelpHtml()) + '</div>';
}
function sharedScopePhotosTabHtml() {
	var html = sharedScopeStatusLineHtml();
	if (_sharedScope.errors.media) html += sharedScopeAccessErrorHtml('Photos', _sharedScope.errors.media);
	if (_sharedScope.loading) html += '<div class="fl-folder-note">Loading shared photos...</div>';
	var uploadAllowed = String(readParamSafe('allowUpload', '')) === 'yes' && typeof tool.requestUpload === 'function';
	var canUpload = canEditNow() && uploadAllowed;
	var scopeName = shareScopeParam();
	var photosHelp = sharedScopeActive()
		? 'Photos are stored in CMS storage and shared by the CMS with every object in the same <strong>' + esc(scopeName) + '</strong>. Click one to use it in your next message.'
		: 'Photos uploaded here stay in this record only. Enable CMS shared data to share them with the whole folder or application.';
	html += '<div class="fl-folder-toolbar">' +
		(canUpload ? '<button type="button" class="fl-btn fl-btn-primary fl-btn-sm" data-modal-act="folder-upload">Upload photo</button>' : '') +
		(sharedScopeActive() ? '<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="folder-refresh">Refresh</button>' : '') +
		folderHelpDetailsHtml('About shared photos', photosHelp) +
		'</div>';
	var images = sharedScopeImages();
	if (!images.length) {
		html += '<div class="fl-folder-empty">' + (sharedScopeActive() ? 'No shared photos in this ' + esc(scopeName) + ' yet.' : 'No photos yet.') + '</div>';
		return html;
	}
	html += '<div class="fl-photo-grid">' + images.map(function (image) {
		var metaParts = [];
		var when = formatWhen(image.at);
		if (when) metaParts.push(when);
		if (image.by) metaParts.push(image.by);
		return '<button type="button" class="fl-photo-item" data-modal-act="folder-pick-photo" data-image-id="' + escAttr(image.id) + '"' + (canEditNow() ? '' : ' disabled') + ' title="Use ' + escAttr(image.name) + ' on the next flyer">' +
			'<span class="fl-photo-thumb-wrap"><img class="fl-photo-thumb" src="' + escAttr(image.url) + '" alt="' + escAttr(image.name) + '" loading="lazy"></span>' +
			'<span class="fl-photo-name">' + esc(image.name) + '</span>' +
			(metaParts.length ? '<span class="fl-photo-meta">' + esc(metaParts.join(' · ')) + '</span>' : '') +
			'</button>';
	}).join('') + '</div>';
	return html;
}
function imageLibraryEnabled() {
	return String(readParamSafe('allowImageLibrary', 'yes')) !== 'no';
}
function imageLibrarySourceById(sourceId) {
	for (var i = 0; i < IMAGE_LIBRARY_SOURCES.length; i++) if (IMAGE_LIBRARY_SOURCES[i].id === sourceId) return IMAGE_LIBRARY_SOURCES[i];
	return IMAGE_LIBRARY_SOURCES[0];
}
function imageLibraryErrorText(code, detail) {
	var messages = {
		not_configured: 'The CMS file relay is not enabled on this field. Set "Enable Large-file Download" (allowFileFetch) to yes.',
		blocked_host: 'The CMS file relay blocked this host. Ask the admin to allow ' + IMAGE_LIBRARY_RELAY_HOSTS + ' in the File Fetch hosts list (or turn on Allow All File Fetch Hosts).',
		invalid_url: 'The image library returned an invalid image URL.',
		too_large: 'The file is larger than the relay limit. Pick another image or use its URL.',
		http_error: 'The image host returned an error.',
		timeout: 'The request timed out. Try again.',
		network: 'The CMS relay could not download this file. Check the host allowlist or the host CORS headers.'
	};
	var text = messages[code] || ('Image library request failed (' + code + ').');
	if (detail) text += ' ' + truncate(String(detail), 150);
	return text;
}
function imageLibrarySetupHtml() {
	return '<div class="fl-folder-setup"><strong>Relay hosts</strong>' +
		'<p>Free image search and downloads go through the CMS file relay (<code>tool.requestFileBinary</code>). Ask the admin to allow these hosts in the field File Fetch settings, or turn on Allow All File Fetch Hosts:</p>' +
		'<ul><li><code>commons.wikimedia.org</code> (Wikimedia search)</li><li><code>upload.wikimedia.org</code> (Wikimedia images)</li><li><code>api.openverse.org</code> (Openverse search and thumbnails)</li></ul>' +
		'<p class="fl-folder-setup-note">Picked images are copied to CMS storage with <code>tool.requestUploadBinary</code> when enabled, so the flyer keeps a stable CMS URL. Pasting an image URL works without the library.</p></div>';
}
function imageLibraryHelpHtml() {
	return '<p><strong>Free sources:</strong> Wikimedia Commons and Openverse (CC0, public domain, CC BY and CC BY-SA). CC0 and public domain photos are attached without a credit line; CC BY and CC BY-SA photos get a very small credit line at the very bottom of the flyer automatically. Never use images you do not have the right to use.</p>' + imageLibrarySetupHtml();
}
function libraryUrlRowHtml() {
	var editable = canEditNow();
	var uploadAllowed = editable && String(readParamSafe('allowUpload', 'yes')) === 'yes' && typeof tool.requestUpload === 'function';
	return '<div class="fl-library-url-row">' +
		'<label class="fl-library-url-label" for="fl-library-url">Or use an image URL</label>' +
		'<input class="fl-library-input" id="fl-library-url" type="url" maxlength="2000" value="' + escAttr(_imageLibrary.urlDraft || '') + '" placeholder="https://example.com/photo.jpg" aria-label="Image URL"' + (editable ? '' : ' disabled') + '>' +
		'<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-side-act="use-image-url"' + (editable ? '' : ' disabled') + '>Use URL</button>' +
		(uploadAllowed ? '<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-side-act="upload-image">Upload photo</button>' : '') +
		'</div>';
}
function libraryResultMeta(result) {
	var bits = [];
	if (result.width && result.height) bits.push(result.width + ' × ' + result.height);
	if (result.source) bits.push(result.source);
	return bits.join(' · ');
}
function mergeLibraryResults(existingResults, incomingResults) {
	var out = Array.isArray(existingResults) ? existingResults.slice() : [];
	var seen = {};
	out.forEach(function (result) {
		if (result) seen[result.id || result.imageUrl || result.thumbUrl] = true;
	});
	(Array.isArray(incomingResults) ? incomingResults : []).forEach(function (result) {
		if (!result) return;
		var key = result.id || result.imageUrl || result.thumbUrl;
		if (!key || seen[key]) return;
		seen[key] = true;
		out.push(result);
	});
	return out;
}
function imageSearchPanelHtml() {
	var editable = canEditNow();
	var html = '<div class="fl-side-images">';
	if (!imageLibraryEnabled()) {
		html += '<div class="fl-folder-statusline"><span>Free image search is off</span>' + folderHelpDetailsHtml('Image search setup', imageLibrarySetupHtml()) + '</div>';
		html += '<details class="fl-library-url-details"><summary>Use an image URL or upload</summary>' + libraryUrlRowHtml() + '</details>';
		html += '</div>';
		return html;
	}
	var sourceOptions = IMAGE_LIBRARY_SOURCES.map(function (sourceOption) {
		return '<option value="' + escAttr(sourceOption.id) + '"' + (sourceOption.id === _imageLibrary.source ? ' selected' : '') + ' title="' + escAttr(sourceOption.name) + '">' + esc(sourceOption.shortName || sourceOption.name) + '</option>';
	}).join('');
	var busy = _imageLibrary.searching || _imageLibrary.loadingMore || !!_imageLibrary.picking;
	html += '<div class="fl-library-search-row">' +
		'<input class="fl-library-input" id="fl-library-query" type="search" maxlength="80" value="' + escAttr(_imageLibrary.query) + '" placeholder="Search free photos… e.g. watercolour painting, coffee shop" aria-label="Search free image library"' + (editable ? '' : ' disabled') + '>' +
		'<select class="fl-library-select" id="fl-library-source" aria-label="Image source"' + (!editable || busy ? ' disabled' : '') + '>' + sourceOptions + '</select>' +
		'<button type="button" class="fl-btn fl-btn-primary fl-btn-sm" data-side-act="search-images"' + (!editable || busy ? ' disabled' : '') + '>' + (_imageLibrary.searching ? 'Searching…' : 'Search') + '</button>' +
		folderHelpDetailsHtml('About the free image library', imageLibraryHelpHtml()) +
		'</div>';
	html += '<details class="fl-library-url-details"><summary>Use an image URL or upload</summary>' + libraryUrlRowHtml() + '</details>';
	if (_imageLibrary.error) {
		html += '<div class="fl-folder-error"><span>' + esc(_imageLibrary.error) + '</span>' + folderHelpDetailsHtml('Image search setup', imageLibrarySetupHtml()) + '</div>';
	} else if (_imageLibrary.searching) {
		html += '<div class="fl-folder-note">Searching ' + esc(imageLibrarySourceById(_imageLibrary.source).name) + ' for "' + esc(_imageLibrary.searchedQuery) + '"…</div>';
	}
	if (_imageLibrary.results.length) {
		html += '<div class="fl-photo-grid fl-library-grid">' + _imageLibrary.results.map(function (result, index) {
			var cachedThumb = _imageLibrary.thumbCache[result.id] || '';
			var isPicking = _imageLibrary.picking === result.id;
			return '<button type="button" class="fl-photo-item fl-library-item' + (isPicking ? ' is-picking' : '') + '" data-side-act="pick-library-image" data-library-index="' + index + '"' + (editable && !_imageLibrary.picking ? '' : ' disabled') + ' aria-label="' + escAttr('Attach image: ' + result.title) + '">' +
				'<span class="fl-photo-thumb-wrap' + (cachedThumb ? '' : ' is-loading') + '"><img class="fl-photo-thumb" data-library-thumb="' + index + '"' + (cachedThumb ? ' src="' + escAttr(cachedThumb) + '"' : '') + ' alt="' + escAttr(result.title) + '" loading="lazy"></span>' +
				(isPicking ? '<span class="fl-library-pick-note">Adding image…</span>' : '') +
				'</button>';
		}).join('') + '</div>';
		if (_imageLibrary.hasMore) {
			html += '<div class="fl-library-more-row"><button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-side-act="load-more-images"' + (!editable || busy ? ' disabled' : '') + '>' + (_imageLibrary.loadingMore ? 'Loading more…' : 'Load more images') + '</button></div>';
		} else if (!_imageLibrary.searching) {
			html += '<div class="fl-library-end-line">All results loaded</div>';
		}
	} else if (!_imageLibrary.searching && !_imageLibrary.error) {
		html += '<div class="fl-folder-empty">Search Wikimedia Commons or Openverse for free-to-use photos, then click one to attach it to the next flyer.</div>';
	}
	html += '</div>';
	return html;
}
function renderPreviewSide() {
	var checksTab = el('fl-side-tab-checks');
	var imagesTab = el('fl-side-tab-images');
	var checksPanel = el('fl-side-checks');
	var imagesPanel = el('fl-side-images');
	if (!checksTab || !imagesTab || !checksPanel || !imagesPanel) return;
	var showImages = _previewSideTab === 'images';
	checksTab.classList.toggle('active', !showImages);
	checksTab.setAttribute('aria-selected', !showImages ? 'true' : 'false');
	imagesTab.classList.toggle('active', showImages);
	imagesTab.setAttribute('aria-selected', showImages ? 'true' : 'false');
	checksPanel.hidden = showImages;
	imagesPanel.hidden = !showImages;
	imagesPanel.innerHTML = imageSearchPanelHtml();
}
function selectPreviewSideTab(tab) {
	_previewSideTab = tab === 'images' ? 'images' : 'checks';
	if (_previewSideTab === 'images' && !_imageLibrary.query && DB.flyer) {
		_imageLibrary.query = cleanText(DB.flyer.kicker || DB.flyer.headline, 60);
	}
	renderPreviewSide();
}

/* ══ Flyer element selection: quick AI actions + bounded style inspector ══ */
function freeElementIndices(element, root) {
	var indices = [];
	var node = element;
	while (node && node !== root) {
		var parent = node.parentElement;
		if (!parent) return null;
		var index = 0;
		var child = parent.firstElementChild;
		while (child && child !== node) { index++; child = child.nextElementSibling; }
		if (child !== node) return null;
		indices.unshift(index);
		node = parent;
	}
	return node === root && indices.length ? indices : null;
}
function freeElementAtIndices(root, indices) {
	var node = root;
	if (!node || !indices || !indices.length) return null;
	for (var i = 0; i < indices.length; i++) {
		var index = indices[i];
		if (!node.children || index < 0 || index >= node.children.length) return null;
		node = node.children[index];
	}
	return node;
}
function freeElementSelector(element, root) {
	var parts = [];
	var node = element;
	while (node && node !== root) {
		var parent = node.parentElement;
		if (!parent) return '';
		var index = Array.prototype.indexOf.call(parent.children, node) + 1;
		var classNames = String(node.getAttribute('class') || '').trim().split(/\s+/).filter(function (name) {
			return /^[A-Za-z0-9_-]+$/.test(name);
		}).slice(0, 2).map(function (name) { return '.' + name; }).join('');
		parts.unshift(String(node.tagName || 'div').toLowerCase() + classNames + ':nth-child(' + index + ')');
		node = parent;
	}
	return node === root ? '.fl-free-root > ' + parts.join(' > ') : '';
}
function freeElementExcerpt(element) {
	if (!element) return '';
	var altText = element.getAttribute ? (element.getAttribute('alt') || element.getAttribute('aria-label') || '') : '';
	var text = cleanText(element.textContent || '', 70);
	return text || cleanText(altText, 70);
}
function freeElementLabel(element) {
	if (!element) return 'Free element';
	var tag = String(element.tagName || 'div').toLowerCase();
	var excerpt = freeElementExcerpt(element);
	return excerpt ? tag.toUpperCase() + ' · "' + truncate(excerpt, 34) + '"' : tag.toUpperCase();
}
function structuredSelectionInfo() {
	if (!DB.flyer || !_elementSelection || _elementSelection.kind === 'free') return null;
	var targetInfo = targetInfoById(DB.flyer, _elementSelection.targetId);
	if (!targetInfo) return null;
	var override = normalizeElementOverride(targetInfo, DB.flyer.overrides ? DB.flyer.overrides[targetInfo.id] : null);
	return { kind: targetInfo.kind, targetId: targetInfo.id, targetInfo: targetInfo, override: override, label: targetInfo.label };
}
function freeSelectionInfo() {
	if (!DB.flyer || !DB.flyer.freeDesign || !_elementSelection || _elementSelection.kind !== 'free') return null;
	var stage = el('fl-stage');
	if (!stage) return null;
	var root = stage.querySelector('.fl-free-root');
	if (!root) return null;
	var node = freeElementAtIndices(root, _elementSelection.freeIndices);
	if (!node) return null;
	return {
		kind: 'free', node: node, freeIndices: _elementSelection.freeIndices,
		freeSelector: _elementSelection.freeSelector,
		freeTag: String(node.tagName || 'div').toLowerCase(),
		freeExcerpt: freeElementExcerpt(node),
		label: freeElementLabel(node)
	};
}
function resolveElementSelectionInfo() {
	return _elementSelection && _elementSelection.kind === 'free' ? freeSelectionInfo() : structuredSelectionInfo();
}
function selectionDomNode(info) {
	var stage = el('fl-stage');
	if (!stage || !info) return null;
	if (info.kind === 'free') {
		var root = stage.querySelector('.fl-free-root');
		return root ? freeElementAtIndices(root, info.freeIndices) : null;
	}
	var safeId = String(info.targetId || '').replace(/"/g, '\\"');
	return stage.querySelector('.fl-flyer [data-fl-target="' + safeId + '"]');
}
function elementBarStyleOptions(info) {
	if (info.kind === 'free') return FREE_QUICK_STYLES.map(function (option) { return { id: option.id, label: option.label }; });
	var styleType = info.kind === 'block' ? info.targetInfo.type : (info.targetInfo.styleType || '');
	return blockStyleOptionsForType(styleType).map(function (styleId) { return { id: styleId, label: blockStyleLabel(styleId) }; });
}
function elementBarHtml(info) {
	var structured = info.kind === 'block' || info.kind === 'legacy';
	var override = structured ? info.override : null;
	var styleOptions = elementBarStyleOptions(info);
	var html = '<div class="fl-el-bar-head"><span class="fl-el-title"><span class="fl-el-tag">Selected</span><strong>' + esc(info.label) + '</strong></span>' +
		'<button type="button" class="fl-el-close" data-el-act="close" aria-label="Close element actions" title="Close element actions">✕</button></div>';
	html += '<div class="fl-el-quick" role="group" aria-label="Quick AI edits">';
	var quickActions = [
		{ id: 'bigger', label: 'Make bigger' },
		{ id: 'smaller', label: 'Make smaller' },
		{ id: 'accent', label: 'Use accent colour' },
		{ id: 'shorter', label: 'Rewrite shorter' },
		{ id: 'reset-ai', label: 'Reset to AI design' }
	];
	quickActions.forEach(function (action) {
		html += '<button type="button" class="fl-el-btn" data-el-act="ai" data-el-ai="' + action.id + '"' + (_aiBusy ? ' disabled' : '') + '>' + esc(action.label) + '</button>';
	});
	if (styleOptions.length) {
		html += '<label class="fl-el-style-send"><span>Switch style</span><select id="fl-el-style-send" aria-label="Switch this element to a style"' + (_aiBusy ? ' disabled' : '') + '><option value="">Choose style…</option>' +
			styleOptions.map(function (option) { return '<option value="' + escAttr(option.id) + '">' + esc(option.label) + '</option>'; }).join('') + '</select></label>';
	}
	html += '</div>';
	if (structured) {
		var selectedStyle = override && override.blockStyle ? override.blockStyle : '';
		var selectedAlign = override && override.align ? override.align : '';
		var selectedColor = override && override.textColor ? override.textColor : 'auto';
		var selectedSize = override && override.sizeStep ? override.sizeStep : 'medium';
		var isCustomColor = selectedColor !== 'auto' && selectedColor !== 'ink' && selectedColor !== 'accent' && selectedColor !== 'muted';
		var customHex = /^#[0-9A-F]{6}$/i.test(selectedColor) ? selectedColor : '#4F46E5';
		html += '<div class="fl-el-inspector" id="fl-el-inspector">';
		html += '<div class="fl-el-inspector-head"><span class="fl-el-inspector-title">Style inspector</span><span class="fl-el-badge">' + (info.kind === 'block' ? 'Block override' : 'Element override') + '</span></div>';
		html += '<div class="fl-el-grid">';
		if (info.kind === 'block') {
			var allowedStyles = blockStyleOptionsForType(info.targetInfo.type);
			var defaultStyle = info.targetInfo.block && info.targetInfo.block.style ? info.targetInfo.block.style : (allowedStyles[0] || 'plain');
			html += '<label class="fl-el-field"><span class="fl-el-label">Style variant</span><select class="fl-el-select" id="fl-el-ov-style" aria-label="Style variant">' +
				'<option value="">Block default (' + esc(blockStyleLabel(defaultStyle)) + ')</option>' +
				styleOptions.map(function (option) { return '<option value="' + escAttr(option.id) + '"' + (selectedStyle === option.id ? ' selected' : '') + '>' + esc(option.label) + '</option>'; }).join('') +
				'</select></label>';
		}
		html += '<div class="fl-el-field"><span class="fl-el-label">Alignment</span><div class="fl-el-seg" role="group" aria-label="Alignment">';
		[{ id: '', label: 'Auto' }, { id: 'left', label: 'Left' }, { id: 'center', label: 'Center' }, { id: 'right', label: 'Right' }].forEach(function (option) {
			var active = selectedAlign === option.id;
			html += '<button type="button" class="fl-el-seg-btn' + (active ? ' active' : '') + '" data-el-align="' + (option.id || 'auto') + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + option.label + '</button>';
		});
		html += '</div></div>';
		html += '<div class="fl-el-field"><span class="fl-el-label">Text colour</span><div class="fl-el-colors" role="group" aria-label="Text colour">';
		[{ id: 'auto', label: 'Auto', swatch: '' }, { id: 'ink', label: 'Ink', swatch: 'ink' }, { id: 'accent', label: 'Accent', swatch: 'accent' }, { id: 'muted', label: 'Muted', swatch: 'muted' }].forEach(function (option) {
			var active = option.id === 'auto' ? (selectedColor === 'auto') : selectedColor === option.id;
			html += '<button type="button" class="fl-el-color-btn' + (active ? ' active' : '') + (option.swatch ? ' swatch-' + option.swatch : '') + '" data-el-color="' + option.id + '" aria-pressed="' + (active ? 'true' : 'false') + '" title="' + escAttr(option.label + ' text colour') + '">' + esc(option.label) + '</button>';
		});
		html += '<label class="fl-el-custom-color' + (isCustomColor ? ' active' : '') + '" title="Custom text colour"><input type="color" id="fl-el-ov-color-custom" value="' + customHex + '" aria-label="Custom text colour"></label>';
		html += '</div></div>';
		html += '<div class="fl-el-field"><span class="fl-el-label">Size step</span><div class="fl-el-seg" role="group" aria-label="Size step">';
		[{ id: 'small', label: 'Small' }, { id: 'medium', label: 'Medium' }, { id: 'large', label: 'Large' }].forEach(function (option) {
			var active = selectedSize === option.id;
			html += '<button type="button" class="fl-el-seg-btn' + (active ? ' active' : '') + '" data-el-size="' + option.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + option.label + '</button>';
		});
		html += '</div></div>';
		html += '</div>';
		html += '<div class="fl-el-inspector-foot"><span class="fl-el-note">Applies instantly; readability, contrast and overflow checks rerun after every change.</span>' +
			'<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-el-act="reset-override"' + (override ? '' : ' disabled') + '>Reset style</button></div>';
		html += '</div>';
	} else {
		html += '<div class="fl-el-free-note">Free design element · quick actions update freeHtml/freeCss through the AI.</div>';
	}
	return html;
}
function renderElementBar() {
	var bar = el('fl-element-bar');
	var stage = el('fl-stage');
	if (stage) {
		var picked = stage.querySelectorAll('.fl-picked');
		for (var i = 0; i < picked.length; i++) picked[i].classList.remove('fl-picked');
	}
	if (!bar) return;
	if (!DB.flyer || !canEditNow() || !stage || !stage.querySelector('.fl-flyer')) {
		if (!DB.flyer) _elementSelection = null;
		bar.hidden = true;
		bar.innerHTML = '';
		return;
	}
	var info = resolveElementSelectionInfo();
	if (!info) {
		_elementSelection = null;
		bar.hidden = true;
		bar.innerHTML = '';
		return;
	}
	var node = selectionDomNode(info);
	if (!node) {
		_elementSelection = null;
		bar.hidden = true;
		bar.innerHTML = '';
		return;
	}
	node.classList.add('fl-picked');
	bar.hidden = false;
	bar.innerHTML = elementBarHtml(info);
}
function clearElementSelection() {
	_elementSelection = null;
	renderElementBar();
}
function selectStructuredElement(targetId) {
	var info = targetInfoById(DB.flyer, targetId);
	if (!info) return;
	_elementSelection = { kind: info.kind, targetId: info.id };
	renderElementBar();
}
function selectFreeElement(element, root) {
	var indices = freeElementIndices(element, root);
	if (!indices) return;
	_elementSelection = { kind: 'free', freeIndices: indices, freeSelector: freeElementSelector(element, root) };
	renderElementBar();
}
function handleStageClick(event) {
	if (!DB.flyer || !canEditNow()) return;
	var stage = el('fl-stage');
	if (!stage) return;
	if (!stage.contains(event.target)) { clearElementSelection(); return; }
	if (DB.flyer.freeDesign && DB.flyer.freeDesign.html) {
		var freeRoot = stage.querySelector('.fl-free-root');
		var clicked = event.target && event.target.nodeType === 1 ? event.target : null;
		if (freeRoot && clicked && clicked !== freeRoot && freeRoot.contains(clicked)) {
			event.preventDefault();
			selectFreeElement(clicked, freeRoot);
		} else clearElementSelection();
		return;
	}
	var targetNode = event.target && event.target.closest ? event.target.closest('[data-fl-target]') : null;
	if (targetNode && stage.contains(targetNode)) {
		event.preventDefault();
		selectStructuredElement(targetNode.getAttribute('data-fl-target'));
	} else clearElementSelection();
}
function updateElementOverride(patch) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var info = structuredSelectionInfo();
	if (!info || !DB.flyer) return;
	var current = normalizeElementOverride(info.targetInfo, DB.flyer.overrides ? DB.flyer.overrides[info.targetId] : null) || {};
	Object.keys(patch || {}).forEach(function (key) {
		var value = patch[key];
		if (value === '' || value === null || value === undefined) delete current[key];
		else current[key] = value;
	});
	var cleaned = normalizeElementOverride(info.targetInfo, current) || {};
	var overrides = normalizeOverrides(DB.flyer.overrides || {}, DB.flyer);
	if (Object.keys(cleaned).length) overrides[info.targetId] = cleaned;
	else delete overrides[info.targetId];
	applySpecOverrides(DB.flyer, overrides);
	renderAll();
	persist();
}
function clearElementOverrideValue(targetId) {
	if (!DB.flyer || !targetId) return;
	var overrides = normalizeOverrides(DB.flyer.overrides || {}, DB.flyer);
	delete overrides[targetId];
	applySpecOverrides(DB.flyer, overrides);
}
function resetElementOverride() {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var info = structuredSelectionInfo();
	if (!info || !DB.flyer) return;
	clearElementOverrideValue(info.targetId);
	renderAll();
	persist();
}
function elementTargetReference(info) {
	if (info.kind === 'block') {
		var block = info.targetInfo.block || {};
		var title = cleanText(block.title || block.headline || block.value || block.text || '', 50);
		var totalBlocks = (DB.flyer && DB.flyer.blocks) ? DB.flyer.blocks.length : 0;
		return 'the "' + blockTypeLabel(info.targetInfo.type) + '" block at position ' + (info.targetInfo.blockIndex + 1) + ' of ' + totalBlocks + (title ? ' ("' + title + '")' : '');
	}
	if (info.kind === 'legacy') return 'the ' + String(info.targetInfo.label || 'element').toLowerCase() + ' element';
	var excerpt = info.freeExcerpt ? ' "' + truncate(info.freeExcerpt, 50) + '"' : '';
	return 'the selected <' + info.freeTag + '> element' + excerpt + ' at selector `' + info.freeSelector + '` inside .fl-free-root';
}
function elementTargetIdLine(info) {
	if (info.kind === 'free') return '';
	return ' Selected target id: "' + info.targetId + '".';
}
function buildElementAiInstruction(info, action, styleId) {
	var ref = elementTargetReference(info);
	var idLine = elementTargetIdLine(info);
	var free = info.kind === 'free';
	if (action === 'bigger') {
		if (free) return 'Make ' + ref + ' bigger in the free design: increase its font size by about 15-20% in freeCss for that selector and keep all other elements, content and layout unchanged. Keep everything inside the frame with no overflow.';
		return 'Make ' + ref + ' bigger in the current structured flyer. For this selected target set the validated override sizeStep to "large" and keep every fact, the layout order and the rest of the flyer unchanged.' + idLine + ' Use the "overrides" object keyed by the selected target id.';
	}
	if (action === 'smaller') {
		if (free) return 'Make ' + ref + ' smaller in the free design: reduce its font size by about 10-15% in freeCss for that selector without dropping below readable sizes, and keep all other elements, content and layout unchanged.';
		return 'Make ' + ref + ' smaller in the current structured flyer. For this selected target set the validated override sizeStep to "small" and keep every fact, the layout order and the rest of the flyer unchanged.' + idLine + ' Use the "overrides" object keyed by the selected target id.';
	}
	if (action === 'accent') {
		if (free) return 'Use the accent colour (var(--accent)) for ' + ref + ' in the free design: update only that selector text colour in freeCss and keep all other elements, content and layout unchanged.';
		return 'Use the accent colour for ' + ref + ' in the current structured flyer. For this selected target set the validated override textColor to "accent" and keep all other overrides, the facts and the rest of the flyer unchanged.' + idLine + ' Use the "overrides" object keyed by the selected target id.';
	}
	if (action === 'shorter') {
		if (free) return 'Rewrite only the text of ' + ref + ' to be about 30% shorter while keeping every fact, number, date and link exact. Update the matching text inside freeHtml and keep the freeCss styling and all other elements unchanged.';
		return 'Rewrite only ' + ref + ' to be about 30% shorter while keeping every fact, number, date and link exact. Update the matching block or field content, keep all style overrides and the rest of the flyer unchanged.' + idLine;
	}
	if (action === 'style') {
		var styleLabel = free ? ((FREE_QUICK_STYLES.filter(function (option) { return option.id === styleId; })[0] || {}).label || styleId) : blockStyleLabel(styleId);
		if (free) {
			var freeStyle = FREE_QUICK_STYLES.filter(function (option) { return option.id === styleId; })[0];
			return 'Switch ' + ref + ' to the "' + styleLabel + '" style in the free design: ' + (freeStyle ? freeStyle.guidance : 'apply the chosen style') + '. Update only that selector in freeCss (and freeHtml only if needed) and keep all content, other elements and layout unchanged.';
		}
		if (info.kind === 'block') {
			return 'Switch ' + ref + ' to the "' + styleLabel + '" style variant. For this selected target set the validated override blockStyle to "' + styleId + '" and keep the content, all other overrides and the rest of the flyer unchanged.' + idLine + ' Use the "overrides" object keyed by the selected target id.';
		}
		return 'Switch ' + ref + ' to the "' + styleLabel + '" style. Rebuild the structured flyer with a block layout that preserves all content and applies the "' + styleId + '" style to the selected element, keeping the rest of the flyer look and all facts unchanged.' + idLine;
	}
	if (action === 'reset-ai') {
		if (free) return 'Reset ' + ref + ' to your default AI design in the free design: restore its natural AI-chosen styling in freeCss (remove any special treatment on that selector) while keeping the content, other elements and layout unchanged.';
		return 'Reset ' + ref + ' to your default AI design for this flyer: clear the override for this selected target and return the element to its natural AI-chosen style, size and colour. Keep the content and the rest of the flyer unchanged.' + idLine + ' Use the "overrides" object keyed by the selected target id.';
	}
	return 'Improve ' + ref + ' without changing the rest of the flyer.' + idLine;
}
function sendElementQuickAction(action, styleId) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	if (_aiBusy) { notify('The AI is still designing — wait a moment.', 'info'); return; }
	var info = resolveElementSelectionInfo();
	if (!info) { clearElementSelection(); return; }
	if (action === 'reset-ai' && (info.kind === 'block' || info.kind === 'legacy')) {
		clearElementOverrideValue(info.targetId);
		renderAll();
		persist();
	}
	var instruction = buildElementAiInstruction(info, action, styleId || '');
	_elementSelection = null;
	renderElementBar();
	sendChatMessage(instruction);
}
function handleElementBarClick(event) {
	var actionButton = event.target.closest ? event.target.closest('[data-el-act]') : null;
	if (actionButton) {
		event.preventDefault();
		var act = actionButton.getAttribute('data-el-act');
		if (act === 'close') { clearElementSelection(); return; }
		if (act === 'reset-override') { resetElementOverride(); return; }
		if (act === 'ai') { sendElementQuickAction(actionButton.getAttribute('data-el-ai'), ''); return; }
	}
	var alignButton = event.target.closest ? event.target.closest('[data-el-align]') : null;
	if (alignButton) {
		event.preventDefault();
		var alignValue = alignButton.getAttribute('data-el-align');
		updateElementOverride({ align: alignValue === 'auto' ? '' : alignValue });
		return;
	}
	var colorButton = event.target.closest ? event.target.closest('[data-el-color]') : null;
	if (colorButton) {
		event.preventDefault();
		var colorValue = colorButton.getAttribute('data-el-color');
		updateElementOverride({ textColor: colorValue === 'auto' ? '' : colorValue });
		return;
	}
	var sizeButton = event.target.closest ? event.target.closest('[data-el-size]') : null;
	if (sizeButton) {
		event.preventDefault();
		var sizeValue = sizeButton.getAttribute('data-el-size');
		updateElementOverride({ sizeStep: sizeValue === 'medium' ? '' : sizeValue });
	}
}
function handleElementBarChange(event) {
	var target = event.target;
	if (!target || !target.id) return;
	if (target.id === 'fl-el-ov-style') { updateElementOverride({ blockStyle: target.value || '' }); return; }
	if (target.id === 'fl-el-ov-color-custom') { updateElementOverride({ textColor: target.value || '' }); return; }
	if (target.id === 'fl-el-style-send') {
		var styleId = target.value;
		target.value = '';
		if (styleId) sendElementQuickAction('style', styleId);
	}
}
function binaryBytesToUint8(result) {
	if (!result || !result.bytes) return null;
	var bytes = result.bytes;
	try {
		if (bytes instanceof ArrayBuffer) return new Uint8Array(bytes);
		if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(bytes)) return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		if (typeof bytes === 'string') {
			var raw = atob(bytes);
			var decoded = new Uint8Array(raw.length);
			for (var i = 0; i < raw.length; i++) decoded[i] = raw.charCodeAt(i);
			return decoded;
		}
		return new Uint8Array(bytes);
	} catch (e) { return null; }
}
function binaryResultText(result) {
	if (!result) return '';
	if (typeof result.text === 'string') return result.text;
	var bytes = binaryBytesToUint8(result);
	if (!bytes) return '';
	if (typeof TextDecoder !== 'undefined') {
		try { return new TextDecoder('utf-8').decode(bytes); } catch (e) {}
	}
	var out = '';
	for (var i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
	try { return decodeURIComponent(escape(out)); } catch (e) { return out; }
}
function mimeFromBinaryResult(result, url) {
	var mime = String((result && result.contentType) || '').split(';')[0].trim().toLowerCase();
	if (/^image\//.test(mime)) return mime;
	var clean = String(url || '').split('?')[0].toLowerCase();
	if (/\.png$/.test(clean)) return 'image/png';
	if (/\.webp$/.test(clean)) return 'image/webp';
	if (/\.gif$/.test(clean)) return 'image/gif';
	if (/\.svg$/.test(clean)) return 'image/svg+xml';
	return 'image/jpeg';
}
function requestBinaryThroughCms(url, maxBytes, timeoutMs, cacheKey, callback) {
	if (!url) { callback('invalid_url', null); return { cancel: function () {} }; }
	if (typeof tool.requestFileBinary !== 'function') { callback('not_configured', null); return { cancel: function () {} }; }
	var finished = false;
	function finish(errorCode, result) {
		if (finished) return;
		finished = true;
		callback(errorCode || null, result || null);
	}
	var options = { url: url, maxBytes: maxBytes || 2000000, timeoutMs: timeoutMs || 20000 };
	if (cacheKey) options.cacheKey = cacheKey;
	try {
		var handle = tool.requestFileBinary(options, finish);
		return handle || { cancel: function () {} };
	} catch (e) {
		try {
			var plainOptions = { url: url, maxBytes: maxBytes || 2000000, timeoutMs: timeoutMs || 20000 };
			return tool.requestFileBinary(plainOptions, finish) || { cancel: function () {} };
		} catch (e2) {
			finish('network', { detail: (e2 && e2.message) ? e2.message : 'requestFileBinary failed' });
			return { cancel: function () {} };
		}
	}
}
function requestJsonThroughCms(url, callback) {
	requestBinaryThroughCms(url, 400000, 20000, '', function (errorCode, result) {
		if (errorCode) { callback(errorCode, result); return; }
		if (result && result.status && result.status >= 400) { callback('http_error', result); return; }
		var text = binaryResultText(result);
		if (!text) { callback('network', { detail: 'empty response' }); return; }
		var parsed = null;
		try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
		if (!parsed) { callback('network', { detail: 'the host did not return JSON (check the host allowlist and CORS)' }); return; }
		callback(null, parsed);
	});
}
function stripHtmlToText(value) {
	return cleanText(String(value || '')
		.replace(/<[^>]*>/g, ' ')
		.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
		.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' '), 120);
}
function cleanImageTitle(title) {
	return cleanText(String(title || '').replace(/^File:/i, '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_+/g, ' '), 100);
}
function wikimediaThumbWidthUrl(thumbUrl, originalWidth) {
	var targetWidth = Math.min(1600, Number(originalWidth) || 1600);
	if (!thumbUrl || targetWidth < 320) return '';
	return String(thumbUrl).replace(/\/\d+px-/, '/' + targetWidth + 'px-');
}
function searchWikimediaCommonsImages(query, pageNumber, callback) {
	if (typeof pageNumber === 'function') { callback = pageNumber; pageNumber = 1; }
	pageNumber = Math.max(1, parseInt(pageNumber, 10) || 1);
	var searchTerm = cleanText(query, 80);
	var resultOffset = (pageNumber - 1) * IMAGE_LIBRARY_PAGE_SIZE;
	var apiUrl = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrsearch=' + encodeURIComponent(searchTerm + ' filetype:bitmap') + '&gsrlimit=' + IMAGE_LIBRARY_PAGE_SIZE + (resultOffset > 0 ? '&gsroffset=' + resultOffset : '') + '&prop=imageinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480';
	requestJsonThroughCms(apiUrl, function (errorCode, data) {
		if (errorCode) { callback(errorCode, data); return; }
		var pages = (data && data.query && data.query.pages && typeof data.query.pages === 'object') ? data.query.pages : {};
		var list = Object.keys(pages).map(function (key) { return pages[key]; }).filter(function (page) { return page && page.imageinfo && page.imageinfo[0]; });
		list.sort(function (a, b) { return (Number(a.index) || 0) - (Number(b.index) || 0); });
		var results = [];
		list.forEach(function (page) {
			if (results.length >= IMAGE_LIBRARY_PAGE_SIZE) return;
			var info = page.imageinfo[0] || {};
			var mime = String(info.mime || '').toLowerCase();
			if (mime && mime.indexOf('image/') !== 0) return;
			if (mime.indexOf('svg') > -1) return;
			var imageUrl = safeUrl(info.url || '');
			var thumbUrl = safeUrl(info.thumburl || '');
			if (!imageUrl || !thumbUrl) return;
			var meta = info.extmetadata || {};
			var creator = stripHtmlToText(meta.Artist && (meta.Artist.value || meta.Artist));
			var license = stripHtmlToText(meta.LicenseShortName && (meta.LicenseShortName.value || meta.LicenseShortName)) || 'Free license';
			var licenseUrl = safeUrl((meta.LicenseUrl && (meta.LicenseUrl.value || meta.LicenseUrl)) || '');
			var landingUrl = safeUrl(info.descriptionurl || '');
			var title = cleanImageTitle(page.title || '');
			var credit = (creator ? creator + ', ' : '') + license + ', via Wikimedia Commons';
			results.push({
				id: 'commons-' + String(page.pageid || results.length),
				source: 'Wikimedia Commons',
				sourceId: 'commons',
				title: title || 'Wikimedia photo',
				creator: creator,
				license: license,
				licenseUrl: licenseUrl,
				landingUrl: landingUrl,
				thumbUrl: thumbUrl,
				imageUrl: imageUrl,
				downloadUrl: wikimediaThumbWidthUrl(thumbUrl, info.width) || imageUrl,
				width: Number(info.width) || 0,
				height: Number(info.height) || 0,
				creditRequired: imageLicenseRequiresCreditText(license),
				credit: truncate(credit, 170)
			});
		});
		var continuation = data && data.continue && typeof data.continue === 'object' ? data.continue : null;
		var hasMore = !!(continuation && (continuation.gsroffset !== undefined || continuation.gsrcontinue !== undefined || String(continuation.continue || '').indexOf('gsroffset') > -1));
		callback(null, { results: results, hasMore: hasMore });
	});
}
function searchOpenverseImages(query, pageNumber, callback) {
	if (typeof pageNumber === 'function') { callback = pageNumber; pageNumber = 1; }
	pageNumber = Math.max(1, parseInt(pageNumber, 10) || 1);
	var searchTerm = cleanText(query, 80);
	var apiUrl = 'https://api.openverse.org/v1/images/?q=' + encodeURIComponent(searchTerm) + '&page_size=' + IMAGE_LIBRARY_PAGE_SIZE + '&page=' + pageNumber + '&license=cc0,pdm,by,by-sa&mature=false';
	requestJsonThroughCms(apiUrl, function (errorCode, data) {
		if (errorCode) { callback(errorCode, data); return; }
		var items = (data && Array.isArray(data.results)) ? data.results : [];
		var results = [];
		items.forEach(function (item) {
			if (results.length >= IMAGE_LIBRARY_PAGE_SIZE || !item) return;
			var imageUrl = safeUrl(item.url || '');
			var thumbUrl = safeUrl(item.thumbnail || '') || imageUrl;
			if (!imageUrl) return;
			var creator = cleanText(item.creator, 60);
			var licenseCode = String(item.license || '').toLowerCase();
			var licenseLabel = licenseCode ? licenseCode.toUpperCase() + (item.license_version ? ' ' + item.license_version : '') : 'Free license';
			var sourceName = cleanText(item.source || item.provider || 'Openverse', 40);
			var credit = (creator ? creator + ', ' : '') + licenseLabel + ', via ' + sourceName;
			var openverseCreditRequired = !(licenseCode === 'cc0' || licenseCode === 'pdm' || licenseCode === 'pd' || licenseCode === 'publicdomain');
			results.push({
				id: 'openverse-' + String(item.id || results.length),
				source: 'Openverse',
				sourceId: 'openverse',
				title: cleanText(item.title, 100) || 'Openverse photo',
				creator: creator,
				license: licenseLabel,
				licenseUrl: safeUrl(item.license_url || ''),
				landingUrl: safeUrl(item.foreign_landing_url || ''),
				thumbUrl: thumbUrl,
				imageUrl: imageUrl,
				downloadUrl: imageUrl,
				width: Number(item.width) || 0,
				height: Number(item.height) || 0,
				creditRequired: openverseCreditRequired,
				credit: truncate(credit, 170)
			});
		});
		var pageCount = Number(data && data.page_count);
		var hasMore = isFinite(pageCount) && pageCount > 0 ? pageNumber < pageCount : items.length >= IMAGE_LIBRARY_PAGE_SIZE;
		callback(null, { results: results, hasMore: hasMore });
	});
}
function applyLibraryThumbToDom(resultIndex, dataUrl) {
	try {
		var image = document.querySelector('#fl-side-images [data-library-thumb="' + resultIndex + '"]');
		if (image) {
			image.src = dataUrl;
			if (image.parentNode) image.parentNode.classList.remove('is-loading');
		}
	} catch (e) {}
}
function loadLibraryThumbnails() {
	var queue = [];
	_imageLibrary.results.forEach(function (result, index) { if (!_imageLibrary.thumbCache[result.id]) queue.push(index); });
	if (!queue.length) return;
	var active = 0, nextIndex = 0;
	function startNext() {
		while (active < 3 && nextIndex < queue.length) {
			var index = queue[nextIndex++];
			active++;
			(function (resultIndex) {
				var result = _imageLibrary.results[resultIndex];
				if (!result) { active--; startNext(); return; }
				requestBinaryThroughCms(result.thumbUrl, 400000, 15000, 'flyer-lib-thumb-' + result.id, function (errorCode, result2) {
					active--;
					if (!errorCode && result2) {
						var bytes = binaryBytesToUint8(result2);
						if (bytes && bytes.length) {
							try {
								var dataUrl = bytesToDataUrl(bytes, mimeFromBinaryResult(result2, result.thumbUrl));
								_imageLibrary.thumbCache[result.id] = dataUrl;
								applyLibraryThumbToDom(resultIndex, dataUrl);
							} catch (e) {}
						}
					}
					startNext();
				});
			})(index);
		}
	}
	startNext();
}
function imageLibrarySearch() {
	if (!canEditNow()) return;
	if (!imageLibraryEnabled()) { _imageLibrary.error = 'The free image search is turned off on this field.'; renderPreviewSide(); return; }
	var queryInput = el('fl-library-query');
	var sourceInput = el('fl-library-source');
	var query = cleanText(queryInput ? queryInput.value : _imageLibrary.query, 80);
	var sourceId = sourceInput && sourceInput.value ? sourceInput.value : _imageLibrary.source;
	if (sourceId !== 'commons' && sourceId !== 'openverse') sourceId = 'commons';
	_imageLibrary.query = query;
	_imageLibrary.source = sourceId;
	_imageLibrary.error = '';
	if (query.length < 2) { _imageLibrary.error = 'Type at least 2 characters to search the free image library.'; renderPreviewSide(); return; }
	if (_imageLibrary.searching || _imageLibrary.loadingMore) return;
	_imageLibrary.searching = true;
	_imageLibrary.loadingMore = false;
	_imageLibrary.searchedQuery = query;
	_imageLibrary.results = [];
	_imageLibrary.pageNumber = 1;
	_imageLibrary.hasMore = false;
	var searchToken = (_imageLibrary.searchToken = (_imageLibrary.searchToken || 0) + 1);
	_previewSideTab = 'images';
	renderPreviewSide();
	function finish(errorCode, payload) {
		if (searchToken !== _imageLibrary.searchToken) return;
		_imageLibrary.searching = false;
		if (errorCode) {
			_imageLibrary.results = [];
			_imageLibrary.hasMore = false;
			_imageLibrary.error = imageLibraryErrorText(errorCode, payload && payload.detail ? payload.detail : '');
			renderPreviewSide();
			return;
		}
		var loadedResults = payload && Array.isArray(payload.results) ? payload.results : [];
		_imageLibrary.results = loadedResults;
		_imageLibrary.hasMore = !!(payload && payload.hasMore);
		_imageLibrary.error = loadedResults.length ? '' : ('No free images matched "' + query + '" on ' + imageLibrarySourceById(sourceId).name + '. Try a simpler search word or switch the source.');
		renderPreviewSide();
		loadLibraryThumbnails();
	}
	if (sourceId === 'openverse') searchOpenverseImages(query, 1, finish);
	else searchWikimediaCommonsImages(query, 1, finish);
}
function loadMoreLibraryImages() {
	if (!canEditNow()) return;
	if (!imageLibraryEnabled()) return;
	if (_imageLibrary.searching || _imageLibrary.loadingMore || _imageLibrary.picking) return;
	if (!_imageLibrary.hasMore || !_imageLibrary.results.length) return;
	var query = cleanText(_imageLibrary.query, 80);
	if (query.length < 2) return;
	var sourceId = _imageLibrary.source === 'openverse' ? 'openverse' : 'commons';
	var nextPageNumber = _imageLibrary.pageNumber + 1;
	var searchToken = _imageLibrary.searchToken;
	_imageLibrary.loadingMore = true;
	_imageLibrary.error = '';
	_previewSideTab = 'images';
	renderPreviewSide();
	function finish(errorCode, payload) {
		if (searchToken !== _imageLibrary.searchToken) return;
		_imageLibrary.loadingMore = false;
		if (errorCode) {
			_imageLibrary.error = imageLibraryErrorText(errorCode, payload && payload.detail ? payload.detail : '') + ' Load more to try again.';
			renderPreviewSide();
			return;
		}
		var incomingResults = payload && Array.isArray(payload.results) ? payload.results : [];
		_imageLibrary.results = mergeLibraryResults(_imageLibrary.results, incomingResults);
		_imageLibrary.pageNumber = nextPageNumber;
		_imageLibrary.hasMore = !!(payload && payload.hasMore);
		_imageLibrary.error = '';
		renderPreviewSide();
		loadLibraryThumbnails();
	}
	if (sourceId === 'openverse') searchOpenverseImages(query, nextPageNumber, finish);
	else searchWikimediaCommonsImages(query, nextPageNumber, finish);
}
function attachLibraryPhoto(url, result, warning) {
	_imageLibrary.picking = '';
	if (!safeImageUrl(url)) {
		_imageLibrary.error = 'The selected image URL could not be used.';
		renderPreviewSide();
		return;
	}
	var imageEntry = {
		id: uid('img'),
		url: url,
		name: cleanText(result.title, 120) || 'Library photo',
		size: 0,
		type: 'image/jpeg',
		at: nowIso(),
		credit: result.credit || '',
		creditUrl: result.landingUrl || '',
		license: result.license || '',
		creditRequired: result.creditRequired === false ? false : imageLicenseRequiresCreditText(result.license || result.credit || ''),
		sourceUrl: result.landingUrl || '',
		source: result.source || 'Image library'
	};
	rememberLocalImage(imageEntry);
	setPendingPhoto(imageEntry, true);
	if (warning) notify(warning, 'warning');
	renderPreviewSide();
	if (sharedScopeActive()) registerSharedScopeMedia(imageEntry, function () {});
}
function pickLibraryImage(resultIndex) {
	if (!canEditNow()) return;
	if (_imageLibrary.picking) return;
	var result = _imageLibrary.results[resultIndex];
	if (!result) return;
	_imageLibrary.picking = result.id;
	_imageLibrary.error = '';
	renderPreviewSide();
	function finishDownload(dataUrl, mime) {
		var fallbackUrl = result.imageUrl;
		var uploadAllowed = String(readParamSafe('allowBinaryUpload', 'yes')) === 'yes' && typeof tool.requestUploadBinary === 'function';
		var estimatedBytes = Math.round(dataUrl.length * 0.75);
		if (!uploadAllowed || estimatedBytes > 5000000) {
			attachLibraryPhoto(fallbackUrl, result, uploadAllowed ? '' : 'Image attached by URL. The copy could not be stored in CMS storage because binary upload is disabled.');
			return;
		}
		var extension = mime === 'image/png' ? '.png' : (mime === 'image/webp' ? '.webp' : (mime === 'image/gif' ? '.gif' : '.jpg'));
		var fileName = (slugify(result.title) || 'library-photo') + '-' + Date.now() + extension;
		try {
			tool.requestUploadBinary({ dataUrl: dataUrl, name: fileName, contentType: mime }, function (uploadError, uploaded) {
				if (!uploadError && uploaded && uploaded.url) attachLibraryPhoto(uploaded.url, result, '');
				else attachLibraryPhoto(fallbackUrl, result, 'Image attached by URL. Storing the copy in CMS storage failed' + (uploadError ? ' (' + uploadError + ')' : '') + '.');
			});
		} catch (e) {
			attachLibraryPhoto(fallbackUrl, result, 'Image attached by URL. Storing the copy in CMS storage failed.');
		}
	}
	function tryDownload(candidates, candidateIndex, lastError) {
		if (candidateIndex >= candidates.length) {
			attachLibraryPhoto(result.imageUrl, result, 'Image attached by URL. The CMS relay could not download a copy' + (lastError ? ' (' + lastError + ')' : '') + ', so PNG export may need this host allowed.');
			return;
		}
		var candidateUrl = candidates[candidateIndex];
		if (!candidateUrl) { tryDownload(candidates, candidateIndex + 1, lastError); return; }
		requestBinaryThroughCms(candidateUrl, 5600000, 30000, 'flyer-lib-image-' + result.id, function (errorCode, binaryResult) {
			if (errorCode || !binaryResult) { tryDownload(candidates, candidateIndex + 1, errorCode || 'network'); return; }
			var bytes = binaryBytesToUint8(binaryResult);
			if (!bytes || !bytes.length) { tryDownload(candidates, candidateIndex + 1, 'network'); return; }
			var mime = mimeFromBinaryResult(binaryResult, candidateUrl);
			if (mime === 'image/svg+xml') { tryDownload(candidates, candidateIndex + 1, 'invalid_url'); return; }
			var dataUrl = '';
			try { dataUrl = bytesToDataUrl(bytes, mime); } catch (e) { tryDownload(candidates, candidateIndex + 1, 'network'); return; }
			finishDownload(dataUrl, mime);
		});
	}
	var candidates = [];
	if (result.downloadUrl) candidates.push(result.downloadUrl);
	if (result.imageUrl && candidates.indexOf(result.imageUrl) === -1) candidates.push(result.imageUrl);
	if (result.thumbUrl && candidates.indexOf(result.thumbUrl) === -1) candidates.push(result.thumbUrl);
	tryDownload(candidates, 0, '');
}
function useLibraryImageUrl() {
	if (!canEditNow()) return;
	var input = el('fl-library-url');
	var raw = cleanText(input ? input.value : _imageLibrary.urlDraft, 2000);
	_imageLibrary.urlDraft = raw;
	var url = safeImageUrl(raw);
	if (!url || !/^https?:\/\//i.test(url)) {
		_imageLibrary.error = 'Enter a full image URL starting with https:// (jpg, png, webp or gif).';
		renderPreviewSide();
		return;
	}
	var fileName = '';
	try {
		var parsed = new URL(url);
		fileName = decodeURIComponent((parsed.pathname.split('/').pop() || ''));
	} catch (e) {}
	var imageEntry = { id: uid('img'), url: url, name: cleanText(fileName, 120) || 'Linked image', size: 0, type: '', at: nowIso() };
	_imageLibrary.error = '';
	_imageLibrary.urlDraft = '';
	rememberLocalImage(imageEntry);
	setPendingPhoto(imageEntry, false);
	notify('Image attached by URL.', 'success');
	renderPreviewSide();
	if (sharedScopeActive()) registerSharedScopeMedia(imageEntry, function () {});
}
function sharedScopeFlyersTabHtml() {
	var html = sharedScopeStatusLineHtml();
	if (_sharedScope.loading) html += '<div class="fl-folder-note">Loading shared memory...</div>';
	var style = effectiveHouseStyle();
	var styleBits = [];
	if (style.template) styleBits.push(templateById(style.template).name);
	if (style.palette) styleBits.push(paletteName(style.palette));
	if (style.accent) styleBits.push(style.accent);
	var scopeName = shareScopeParam();
	var flyersHelp = sharedScopeActive()
		? 'Flyers saved in the shared memory of this <strong>' + esc(scopeName) + '</strong> are sent to the AI, so new flyers can match their look and reuse their facts.'
		: 'Flyers saved in this record\'s memory are sent to the AI in this record.';
	html += '<div class="fl-folder-style-line"><span class="fl-folder-style-label">House style</span>' +
		(styleBits.length
			? '<span class="fl-folder-style-value">' + esc(styleBits.join(' · ')) + '</span>'
			: '<span class="fl-folder-style-none">Not set yet</span>') +
		folderHelpDetailsHtml('About previous flyers', flyersHelp) + '</div>';
	var flyers = _sharedScope.flyers || [];
	if (!flyers.length) {
		html += '<div class="fl-folder-empty">' + (sharedScopeActive() ? 'No flyers in this shared ' + esc(scopeName) + ' yet.' : 'No flyers saved yet.') + '</div>';
		return html;
	}
	html += '<div class="fl-folder-flyer-list">' + flyers.map(function (flyer) {
		var metaParts = [];
		if (flyer.format) metaParts.push(formatById(flyer.format).name);
		if (flyer.template) metaParts.push(templateById(flyer.template).name);
		if (flyer.palette) metaParts.push(paletteName(flyer.palette));
		if (flyer.accent) metaParts.push(flyer.accent);
		if (flyer.font) metaParts.push('font ' + flyer.font);
		if (flyer.bg) metaParts.push('bg ' + flyer.bg);
		if (flyer.blocks) metaParts.push('blocks ' + flyer.blocks);
		if (flyer.freeDesign) metaParts.push('free HTML/CSS');
		if (flyer.at) { var when = formatWhen(flyer.at); if (when) metaParts.push(when); }
		if (flyer.source) metaParts.push(flyer.source);
		return '<div class="fl-folder-flyer"><div class="fl-folder-flyer-headline">' + esc(flyer.headline) + '</div>' +
			(metaParts.length ? '<div class="fl-folder-flyer-meta">' + esc(metaParts.join(' · ')) + '</div>' : '') + '</div>';
	}).join('') + '</div>';
	return html;
}
function sharedMemoryDraftFromState() {
	var memory = _sharedScope.memory || normalizeSharedMemory(DB.localMemory);
	var style = effectiveHouseStyle();
	return {
		subject: memory.subject,
		summary: memory.summary,
		facts: (memory.facts || []).map(function (fact) { return { label: fact.label, value: fact.value }; }),
		houseStyle: { template: style.template || '', palette: style.palette || '', accent: style.accent || '' }
	};
}
function sharedMemoryTabHtml() {
	var draft = _sharedMemoryDraft || sharedMemoryDraftFromState();
	var editable = canEditNow();
	var disabledAttribute = editable ? '' : ' disabled';
	var scopeName = shareScopeParam();
	var html = sharedScopeStatusLineHtml();
	if (_sharedScope.errors.memory) html += sharedScopeAccessErrorHtml('Memory', _sharedScope.errors.memory);
	if (_sharedScope.loading) html += '<div class="fl-folder-note">Loading shared memory...</div>';
	function selectHtml(id, value, options, emptyLabel) {
		return '<select class="fl-mem-select" id="' + id + '"' + disabledAttribute + '>' +
			'<option value="">' + esc(emptyLabel) + '</option>' +
			options.map(function (option) {
				return '<option value="' + escAttr(option.id) + '"' + (option.id === value ? ' selected' : '') + '>' + esc(option.name) + '</option>';
			}).join('') + '</select>';
	}
	var templateOptions = TEMPLATES.map(function (template) { return { id: template.id, name: template.name }; });
	var paletteOptions = PALETTE_IDS.map(function (id) { return { id: id, name: paletteName(id) }; });
	var memoryHelp = sharedScopeActive()
		? 'Shared by the CMS with every object in the same <strong>' + esc(scopeName) + '</strong> and sent with every flyer prompt in that scope, so you do not repeat the venue, phone, website, tone or look in every chat.'
		: 'Stored in this record only and sent with flyer prompts in this record. Set shareScope to folder or application and enable the CMS shared-data API to share it between objects.';
	html += '<div class="fl-folder-style-line"><span class="fl-folder-style-label">' + (sharedScopeActive() ? 'Shared memory' : 'This flyer\'s memory') + '</span>' +
		'<span class="fl-folder-style-none">' + (sharedScopeActive() ? 'Sent to the AI with every flyer in this ' + esc(scopeName) : 'Sent to the AI in this record only') + '</span>' +
		folderHelpDetailsHtml('About shared memory', memoryHelp) + '</div>';
	html += '<div class="fl-mem-field"><label class="fl-mem-label" for="fl-mem-subject">Subject</label>' +
		'<input class="fl-mem-input" id="fl-mem-subject" type="text" maxlength="120" value="' + escAttr(draft.subject || '') + '" placeholder="e.g. Riverside Studio workshops"' + disabledAttribute + '></div>';
	html += '<div class="fl-mem-field"><label class="fl-mem-label" for="fl-mem-summary">Notes for the AI</label>' +
		'<textarea class="fl-mem-textarea" id="fl-mem-summary" rows="2" maxlength="1200" placeholder="Tone, audience, recurring details…"' + disabledAttribute + '>' + esc(draft.summary || '') + '</textarea></div>';
	html += '<div class="fl-mem-style-row">' +
		'<div class="fl-mem-field"><label class="fl-mem-label" for="fl-mem-style-template">Template</label>' + selectHtml('fl-mem-style-template', draft.houseStyle.template, templateOptions, 'No preference') + '</div>' +
		'<div class="fl-mem-field"><label class="fl-mem-label" for="fl-mem-style-palette">Palette</label>' + selectHtml('fl-mem-style-palette', draft.houseStyle.palette, paletteOptions, 'No preference') + '</div>' +
		'<div class="fl-mem-field"><label class="fl-mem-label" for="fl-mem-style-accent">Accent</label>' +
		'<input class="fl-mem-input" id="fl-mem-style-accent" type="text" maxlength="7" value="' + escAttr(draft.houseStyle.accent || '') + '" placeholder="#EA580C"' + disabledAttribute + '></div>' +
		'</div>';
	html += '<div class="fl-mem-facts-head"><span class="fl-mem-label">Facts</span>' +
		(editable && draft.facts.length < 12 ? '<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="folder-fact-add">+ Add</button>' : '') + '</div>';
	if (!draft.facts.length) {
		html += '<div class="fl-folder-empty">No facts yet. Add one or ask the AI to "remember" it.</div>';
	} else {
		html += '<div class="fl-mem-facts">' + draft.facts.map(function (fact, index) {
			return '<div class="fl-mem-fact-row" data-fact-row="' + index + '">' +
				'<input class="fl-mem-input fl-mem-fact-label" id="fl-mem-fact-label-' + index + '" type="text" maxlength="24" value="' + escAttr(fact.label || '') + '" placeholder="Label"' + disabledAttribute + '>' +
				'<input class="fl-mem-input fl-mem-fact-value" id="fl-mem-fact-value-' + index + '" type="text" maxlength="120" value="' + escAttr(fact.value || '') + '" placeholder="Value"' + disabledAttribute + '>' +
				(editable ? '<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm fl-mem-fact-remove" data-modal-act="folder-fact-remove" data-fact-index="' + index + '" aria-label="Remove fact" title="Remove fact">✕</button>' : '') +
				'</div>';
		}).join('') + '</div>';
	}
	if (editable) {
		html += '<div class="fl-modal-actions fl-folder-memory-actions"><span class="fl-mem-status" id="fl-mem-status">' + esc(_sharedScope.memoryStatus || '') + '</span>' +
			'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="folder-close">Close</button>' +
			'<button type="button" class="fl-btn fl-btn-primary fl-btn-sm" data-modal-act="folder-save-memory">Save memory</button></div>';
	}
	return html;
}
function renderSharedWorkspaceModal() {
	if (!_sharedModalOpen) return;
	var bodyHtml = sharedScopePhotosTabHtml();
	if (_sharedModalTab === 'flyers') bodyHtml = sharedScopeFlyersTabHtml();
	else if (_sharedModalTab === 'memory') bodyHtml = sharedMemoryTabHtml();
	var scopeName = shareScopeParam();
	var subtitle = sharedScopeActive()
		? '<p class="fl-modal-sub">Shared by the CMS · <strong>' + esc(scopeName) + '</strong> scope <span class="fl-folder-style-none">(resolved from this object)</span></p>'
		: (sharedScopeUnavailable()
			? '<p class="fl-modal-sub">Local to this record · CMS shared-data API not available</p>'
			: '<p class="fl-modal-sub">Local to this record · sharing off</p>');
	openModal(
		'<div class="fl-modal-head"><div class="fl-modal-title">Photos &amp; shared memory</div>' +
		'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="close" aria-label="Close">✕</button></div>' +
		subtitle +
		sharedScopeSyncStatusHtml() +
		sharedScopeTabsHtml() +
		'<div class="fl-folder-body" id="fl-folder-body" role="tabpanel">' + bodyHtml + '</div>'
	);
}
function refreshSharedWorkspaceModal() {
	if (!_sharedModalOpen) return;
	if (_sharedModalTab === 'memory' && _sharedMemoryDraft) return;
	renderSharedWorkspaceModal();
}
function captureSharedMemoryDraft() {
	if (_sharedModalTab !== 'memory') return;
	var subjectInput = el('fl-mem-subject');
	if (!subjectInput) return;
	var draft = _sharedMemoryDraft || sharedMemoryDraftFromState();
	draft.subject = cleanText(subjectInput.value, 120);
	var summaryInput = el('fl-mem-summary');
	draft.summary = summaryInput ? cleanText(summaryInput.value, 1200) : '';
	var templateSelect = el('fl-mem-style-template');
	var paletteSelect = el('fl-mem-style-palette');
	var accentInput = el('fl-mem-style-accent');
	draft.houseStyle = {
		template: templateSelect && TEMPLATE_IDS.indexOf(templateSelect.value) > -1 ? templateSelect.value : '',
		palette: paletteSelect && PALETTE_IDS.indexOf(paletteSelect.value) > -1 ? paletteSelect.value : '',
		accent: accentInput ? String(accentInput.value || '').trim() : ''
	};
	var factRows = qsa('[data-fact-row]', el('fl-modal') || document);
	draft.facts = factRows.map(function (row) {
		var index = row.getAttribute('data-fact-row');
		var labelInput = el('fl-mem-fact-label-' + index);
		var valueInput = el('fl-mem-fact-value-' + index);
		return { label: labelInput ? labelInput.value : '', value: valueInput ? valueInput.value : '' };
	});
	_sharedMemoryDraft = draft;
}
function saveSharedMemoryFromModal() {
	if (!canEditNow()) return;
	captureSharedMemoryDraft();
	var draft = _sharedMemoryDraft || sharedMemoryDraftFromState();
	var existing = _sharedScope.memory || normalizeSharedMemory(DB.localMemory);
	_sharedScope.memory = normalizeSharedMemory({
		subject: draft.subject,
		summary: draft.summary,
		facts: draft.facts,
		houseStyle: draft.houseStyle,
		flyers: existing.flyers,
		updatedAt: existing.updatedAt,
		updatedBy: existing.updatedBy
	});
	_sharedMemoryDraft = null;
	_sharedScope.memoryStatus = 'Saving...';
	renderSharedWorkspaceModal();
	persistSharedScopeMemory(function (err) {
		if (err) {
			_sharedScope.memoryStatus = 'Could not save: ' + truncate(sharedScopeErrorText(err), 140);
			renderSharedWorkspaceModal();
			return;
		}
		persist();
		rebuildSharedFlyerList();
		renderSharedScopeIndicator();
		_sharedScope.memoryStatus = sharedScopeActive() ? 'Saved to shared memory ✓' : 'Saved in this record ✓';
		renderSharedWorkspaceModal();
		notify(sharedScopeActive() ? 'Shared memory saved.' : 'Memory saved in this record.', 'success');
	});
}
function handleSharedWorkspaceModalClick(target) {
	var act = target.getAttribute('data-modal-act');
	if (!act) return;
	if (act === 'close' || act === 'folder-close') { closeModal(); return; }
	if (act === 'folder-tab') {
		captureSharedMemoryDraft();
		var nextTab = target.getAttribute('data-tab');
		if (nextTab === 'photos' || nextTab === 'flyers' || nextTab === 'memory') _sharedModalTab = nextTab;
		renderSharedWorkspaceModal();
		return;
	}
	if (act === 'folder-refresh') {
		captureSharedMemoryDraft();
		_sharedScope.memoryStatus = '';
		_sharedMemoryDraft = null;
		loadSharedScopeWorkspace();
		renderSharedWorkspaceModal();
		return;
	}
	if (act === 'folder-upload') { uploadImageToLibrary(); return; }
	if (act === 'folder-pick-photo') { pickSharedPhoto(target.getAttribute('data-image-id')); return; }
	if (act === 'folder-fact-add') {
		captureSharedMemoryDraft();
		if (!_sharedMemoryDraft) _sharedMemoryDraft = sharedMemoryDraftFromState();
		if (_sharedMemoryDraft.facts.length < 12) _sharedMemoryDraft.facts.push({ label: '', value: '' });
		renderSharedWorkspaceModal();
		return;
	}
	if (act === 'folder-fact-remove') {
		captureSharedMemoryDraft();
		if (!_sharedMemoryDraft) _sharedMemoryDraft = sharedMemoryDraftFromState();
		var removeIndex = parseInt(target.getAttribute('data-fact-index'), 10);
		if (!isNaN(removeIndex)) _sharedMemoryDraft.facts.splice(removeIndex, 1);
		renderSharedWorkspaceModal();
		return;
	}
	if (act === 'folder-save-memory') { saveSharedMemoryFromModal(); return; }
}
function openSharedWorkspaceModal(tab) {
	_sharedModalTab = (tab === 'flyers' || tab === 'memory') ? tab : 'photos';
	_sharedMemoryDraft = null;
	_sharedModalOpen = true;
	_sharedScope.memoryStatus = '';
	_modalClickHandler = function (target) { handleSharedWorkspaceModalClick(target); };
	renderSharedWorkspaceModal();
	if (!_sharedScope.loading) loadSharedScopeWorkspace();
}
function pickSharedPhoto(imageId) {
	if (!canEditNow()) return;
	var images = sharedScopeImages();
	var chosen = null;
	for (var i = 0; i < images.length; i++) if (images[i].id === imageId) { chosen = images[i]; break; }
	if (!chosen) return;
	setPendingPhoto(chosen, true);
}
function setPendingPhoto(imageEntry, fromLibrary) {
	var pendingCredit = cleanText(imageEntry.credit, 180);
	var pendingLicense = cleanText(imageEntry.license, 60);
	var pendingCreditRequired = imageEntry.creditRequired === false ? false : (imageEntry.creditRequired === true ? true : (pendingCredit ? imageLicenseRequiresCreditText(pendingLicense || pendingCredit) : false));
	_pendingImage = {
		url: imageEntry.url,
		name: imageEntry.name || 'Photo',
		fromLibrary: !!fromLibrary,
		credit: pendingCredit,
		creditUrl: safeUrl(imageEntry.creditUrl || imageEntry.sourceUrl || ''),
		license: pendingLicense,
		creditRequired: pendingCreditRequired,
		source: cleanText(imageEntry.source, 60)
	};
	if (_sharedModalOpen) closeModal();
	renderAttachCard();
	resolveImageDataUrl(_pendingImage.url, function () {});
	var input = el('fl-chat-input');
	if (input && !input.value.trim()) input.placeholder = 'Photo attached — describe the flyer…';
	if (fromLibrary) notify('Photo attached: ' + truncate(_pendingImage.name, 40), 'success');
}
function uploadImageToLibrary() {
	if (!canEditNow()) { notify('Read-only mode - photos cannot be uploaded.', 'warning'); return; }
	if (String(readParamSafe('allowUpload', '')) !== 'yes') { notify('Photo upload is not enabled on this field.', 'warning'); return; }
	if (typeof tool.requestUpload !== 'function') { notify('Upload is not available in this environment.', 'warning'); return; }
	tool.requestUpload('image/*', function (err, file) {
		if (err || !file || !file.url) { notify('Upload failed' + (err ? ': ' + err : ''), 'error'); return; }
		var imageEntry = {
			id: uid('img'),
			url: file.url,
			name: cleanText(file.name, 120) || 'Photo',
			size: Number(file.size) || 0,
			type: cleanText(file.type, 60),
			at: nowIso()
		};
		rememberLocalImage(imageEntry);
		setPendingPhoto(imageEntry, false);
		if (sharedScopeActive()) {
			notify('Photo uploaded - adding it to shared photos...', 'info');
			registerSharedScopeMedia(imageEntry, function (savedImage) {
				notify(savedImage ? 'Photo saved to shared ' + shareScopeParam() + ' photos.' : 'Photo attached, but it could not be added to shared photos.', savedImage ? 'success' : 'warning');
			});
		} else {
			notify(sharedScopeUnavailable() ? 'Photo attached. CMS shared data is not available, so it stays in this record.' : 'Photo attached.', 'success');
		}
	});
}
function openCopyFallback(text) {
	_modalClickHandler = function (target) { if (target.getAttribute('data-modal-act') === 'close') closeModal(); };
	openModal(
		'<div class="fl-modal-head"><div class="fl-modal-title">Copy manually</div>' +
		'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="close" aria-label="Close">✕</button></div>' +
		'<p class="fl-modal-sub">The clipboard is blocked in this frame. Select the text below and copy it (Ctrl+C / Cmd+C).</p>' +
		'<textarea class="fl-chat-input" id="fl-copy-text" rows="10" style="width:100%;min-height:220px" readonly>' + esc(text) + '</textarea>' +
		'<div class="fl-modal-actions"><button type="button" class="fl-btn fl-btn-primary" data-modal-act="close">Close</button></div>'
	);
	var area = el('fl-copy-text');
	if (area) { area.focus(); area.select(); }
}
function confirmDialog(title, message, confirmLabel, onConfirm) {
	_modalClickHandler = function (target) {
		var act = target.getAttribute('data-modal-act');
		if (act === 'close') { closeModal(); return; }
		if (act === 'confirm') { closeModal(); if (onConfirm) onConfirm(); }
	};
	openModal(
		'<div class="fl-modal-head"><div class="fl-modal-title">' + esc(title) + '</div>' +
		'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="close" aria-label="Close">✕</button></div>' +
		'<p class="fl-confirm-text">' + esc(message) + '</p>' +
		'<div class="fl-modal-actions"><button type="button" class="fl-btn fl-btn-ghost" data-modal-act="close">Cancel</button>' +
		'<button type="button" class="fl-btn fl-btn-primary" data-modal-act="confirm">' + esc(confirmLabel || 'Continue') + '</button></div>'
	);
}

/* ══ User actions ══ */
function selectFormat(id) {
	var format = formatById(id);
	if (format.id === DB.format) return;
	DB.format = format.id;
	renderAll();
	persist();
}
function startNewFlyer() {
	if (!DB.flyer && !CHAT.messages.length) { notify('Nothing to reset — describe a new flyer to start.', 'info'); return; }
	confirmDialog('Start a new flyer?', 'Chat and canvas are cleared. The current flyer stays in History.', 'Start new flyer', function () {
		if (DB.flyer && !flyerAlreadyInHistory(DB.flyer)) pushHistoryEntry(DB.flyer, DB.flyerFormat || DB.format, DB.flyer.headline);
		syncActiveAlternative();
		if (_activeSessionId) saveCurrentSession();
		CHAT.messages = [];
		DB.activeAlternativeId = '';
		DB.flyer = null;
		DB.flyerFormat = '';
		DB.activeSessionId = '';
		DB.chatCache = { sessionId: '', messages: [] };
		_activeSessionId = '';
		_pendingImage = null;
		_elementSelection = null;
		resetChatPlaceholder();
		persist();
		renderAll();
		notify('Started a new flyer', 'success');
	});
}
function fitCurrentFlyerToFormat() {
	if (!DB.flyer) return;
	var format = formatById(DB.format);
	sendChatMessage('Refit the current flyer for the ' + format.name + ' format (' + format.w + ' × ' + format.h + ' px, ' + format.hint + '). Keep all the information and the same look; adapt the layout, copy length and hierarchy for this format.');
}
function attachImage() {
	if (!canEditNow()) return;
	openSharedWorkspaceModal('photos');
}
function clearPendingImage() {
	_pendingImage = null;
	renderAttachCard();
	resetChatPlaceholder();
}
function fillChatInput(text, statusHint) {
	var input = el('fl-chat-input');
	if (!input || input.disabled) return;
	input.value = String(text || '');
	try { input.focus(); input.setSelectionRange(input.value.length, input.value.length); } catch (e) {}
	input.scrollTop = input.scrollHeight;
	var status = el('fl-chat-status');
	if (status && statusHint) status.textContent = statusHint;
}
function submitChatInput() {
	var input = el('fl-chat-input');
	if (!input) return;
	var text = input.value.trim();
	if (!text) { notify('Describe the flyer first.', 'info'); return; }
	if (_aiBusy) return;
	input.value = '';
	sendChatMessage(text);
}
function copyCaption() {
	if (!DB.flyer) return;
	var caption = DB.flyer.caption || '';
	var tags = (DB.flyer.hashtags || []).map(function (tag) { return '#' + tag; }).join(' ');
	var text = [caption, tags].filter(Boolean).join('\n\n');
	if (!text) { notify('No post message yet - ask the AI to add one.', 'info'); return; }
	copyText(text, 'Post message copied');
}

/* ══ Events ══ */
function bindEvents() {
	var formats = el('fl-formats');
	if (formats) formats.addEventListener('click', function (event) {
		var button = event.target.closest ? event.target.closest('[data-format]') : null;
		if (!button) return;
		setDesignMenuOpen(designMenuById('fl-format-picker'), false);
		selectFormat(button.getAttribute('data-format'));
	});
	DESIGN_MENUS.forEach(function (config) {
		var trigger = el(config.triggerId);
		var menu = el(config.menuId);
		if (trigger) {
			trigger.addEventListener('click', function () { toggleDesignMenu(config); });
			trigger.addEventListener('keydown', function (event) {
				if (event.key !== 'ArrowDown') return;
				var menuNode = el(config.menuId);
				if (menuNode && menuNode.hidden) { event.preventDefault(); toggleDesignMenu(config); }
			});
		}
		if (menu) menu.addEventListener('keydown', function (event) { handleDesignMenuKeydown(config, event); });
	});
	var styleMenu = el('fl-style-menu');
	if (styleMenu) styleMenu.addEventListener('click', function (event) {
		var button = event.target.closest ? event.target.closest('[data-style-choice]') : null;
		if (!button) return;
		setDesignMenuOpen(designMenuById('fl-style-picker'), false);
		selectStyleChoice(button.getAttribute('data-style-choice'));
	});
	var paletteMenu = el('fl-palette-menu');
	if (paletteMenu) paletteMenu.addEventListener('click', function (event) {
		var button = event.target.closest ? event.target.closest('[data-palette-choice]') : null;
		if (!button) return;
		setDesignMenuOpen(designMenuById('fl-palette-picker'), false);
		selectPaletteChoice(button.getAttribute('data-palette-choice'));
	});
	document.addEventListener('click', function (event) {
		var clickTarget = event.target;
		DESIGN_MENUS.forEach(function (config) {
			var picker = el(config.id);
			if (picker && clickTarget && clickTarget.closest && !picker.contains(clickTarget)) setDesignMenuOpen(config, false);
		});
	});
	var starters = el('fl-starters');
	if (starters) starters.addEventListener('click', function (event) {
		var button = event.target.closest ? event.target.closest('[data-starter]') : null;
		if (!button) return;
		var starter = STARTER_PROMPTS[parseInt(button.getAttribute('data-starter'), 10)];
		if (starter) fillChatInput(starter.text, 'Example placed in the chat box. Edit it, then press Design.');
	});
	var messages = el('fl-chat-messages');
	if (messages) messages.addEventListener('click', function (event) {
		var chip = event.target.closest ? event.target.closest('[data-suggest]') : null;
		if (chip) fillChatInput(chip.getAttribute('data-suggest'), 'Instruction placed in the chat box. Edit it, then press Design.');
	});
	var sendBtn = el('btn-chat-send');
	if (sendBtn) sendBtn.addEventListener('click', submitChatInput);
	var input = el('fl-chat-input');
	if (input) input.addEventListener('keydown', function (event) {
		if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
			event.preventDefault();
			submitChatInput();
		}
	});
	var attachBtn = el('btn-attach');
	if (attachBtn) attachBtn.addEventListener('click', attachImage);
	var attachClear = el('btn-attach-clear');
	if (attachClear) attachClear.addEventListener('click', clearPendingImage);
	var referenceBtn = el('btn-reference');
	if (referenceBtn) referenceBtn.addEventListener('click', handleReferenceUpload);
	var referenceClear = el('btn-ref-clear');
	if (referenceClear) referenceClear.addEventListener('click', clearReferenceTemplate);
	var newChatBtn = el('btn-new-chat');
	if (newChatBtn) newChatBtn.addEventListener('click', startNewFlyer);
	var openSharedBtn = el('btn-open-shared');
	if (openSharedBtn) openSharedBtn.addEventListener('click', function () { openSharedWorkspaceModal('photos'); });
	var openBriefBtn = el('btn-open-brief');
	if (openBriefBtn) openBriefBtn.addEventListener('click', openBriefModal);
	var openVersionsBtn = el('btn-open-history');
	if (openVersionsBtn) openVersionsBtn.addEventListener('click', function () { openDesignsModal('versions'); });
	var openAlternativesBtn = el('btn-open-alternatives');
	if (openAlternativesBtn) openAlternativesBtn.addEventListener('click', function () { openDesignsModal('alternatives'); });
	var freeModeBtn = el('btn-free-mode');
	if (freeModeBtn) freeModeBtn.addEventListener('click', toggleDesignMode);
	var fitBtn = el('btn-fit-format');
	if (fitBtn) fitBtn.addEventListener('click', fitCurrentFlyerToFormat);
	var exportPdfBtn = el('btn-export-pdf');
	if (exportPdfBtn) exportPdfBtn.addEventListener('click', exportPdf);
	var exportPngBtn = el('btn-export-png');
	if (exportPngBtn) exportPngBtn.addEventListener('click', exportPng);
	var downloadHtmlBtn = el('btn-download-html');
	if (downloadHtmlBtn) downloadHtmlBtn.addEventListener('click', downloadHtmlFile);
	var copyHtmlBtn = el('btn-copy-html');
	if (copyHtmlBtn) copyHtmlBtn.addEventListener('click', copyHtmlToClipboard);
	var copyCaptionBtn = el('btn-copy-caption');
	if (copyCaptionBtn) copyCaptionBtn.addEventListener('click', copyCaption);
	var overlay = el('fl-modal-overlay');
	if (overlay) overlay.addEventListener('click', function (event) {
		if (event.target === overlay) { closeModal(); return; }
		var modal = el('fl-modal');
		if (modal && modal.contains(event.target)) {
			var target = event.target.closest ? event.target.closest('[data-modal-act]') : null;
			if (target && _modalClickHandler) _modalClickHandler(target, event);
		}
	});
	var previewSide = document.querySelector('.fl-preview-side');
	if (previewSide) {
		previewSide.addEventListener('click', function (event) {
			var tabButton = event.target.closest ? event.target.closest('[data-side-tab]') : null;
			if (tabButton) {
				selectPreviewSideTab(tabButton.getAttribute('data-side-tab'));
				return;
			}
			var actionButton = event.target.closest ? event.target.closest('[data-side-act]') : null;
			if (!actionButton) return;
			var sideAction = actionButton.getAttribute('data-side-act');
			if (sideAction === 'search-images') imageLibrarySearch();
			else if (sideAction === 'load-more-images') loadMoreLibraryImages();
			else if (sideAction === 'pick-library-image') pickLibraryImage(parseInt(actionButton.getAttribute('data-library-index'), 10));
			else if (sideAction === 'use-image-url') useLibraryImageUrl();
			else if (sideAction === 'upload-image') uploadImageToLibrary();
		});
		previewSide.addEventListener('input', function (event) {
			var field = event.target;
			if (!field || !field.id) return;
			if (field.id === 'fl-library-query') _imageLibrary.query = field.value;
			else if (field.id === 'fl-library-url') _imageLibrary.urlDraft = field.value;
		});
		previewSide.addEventListener('change', function (event) {
			var field = event.target;
			if (field && field.id === 'fl-library-source') _imageLibrary.source = field.value === 'openverse' ? 'openverse' : 'commons';
		});
		previewSide.addEventListener('keydown', function (event) {
			if (event.key !== 'Enter' || !event.target || !event.target.id) return;
			if (event.target.id === 'fl-library-query') { event.preventDefault(); imageLibrarySearch(); }
			else if (event.target.id === 'fl-library-url') { event.preventDefault(); useLibraryImageUrl(); }
		});
	}
	var stageWrap = el('fl-stage-wrap');
	if (stageWrap) {
		stageWrap.addEventListener('click', function (event) {
			if (event.target && event.target.closest && event.target.closest('#fl-element-bar')) { handleElementBarClick(event); return; }
			handleStageClick(event);
		});
		stageWrap.addEventListener('change', function (event) {
			if (event.target && event.target.closest && event.target.closest('#fl-element-bar')) handleElementBarChange(event);
		});
	}
	document.addEventListener('keydown', function (event) {
		if (event.key === 'Escape') {
			var anyMenuOpen = false;
			DESIGN_MENUS.forEach(function (config) {
				var menu = el(config.menuId);
				if (menu && !menu.hidden) { anyMenuOpen = true; setDesignMenuOpen(config, false); }
			});
			if (anyMenuOpen) return;
			var modalOverlay = el('fl-modal-overlay');
			if (modalOverlay && modalOverlay.style.display !== 'none') closeModal();
			else if (_elementSelection) clearElementSelection();
		}
	});
	var resizeTimer = null;
	window.addEventListener('resize', function () {
		if (resizeTimer) clearTimeout(resizeTimer);
		resizeTimer = setTimeout(function () { scalePreview(); }, 80);
	});
}

/* ══ Boot ══ */
tool.onReady(function (val) {
	var badge = el('build-badge');
	if (badge) badge.textContent = 'tool build ' + TOOL_BUILD;
	injectFlyerCss();

	DB = normalizeDB(val);
	CHAT.messages = (DB.chatCache && DB.chatCache.messages) ? DB.chatCache.messages.slice() : [];

	tool.declareOutput({
		type: 'object',
		description: 'AI Flyer Builder - selected format, current flyer spec, saved versions, alternatives and chat session link',
		properties: {
			version: { type: 'number' },
			format: { type: 'string' },
			designMode: { type: 'string' },
			flyerFormat: { type: 'string' },
			flyer: { type: 'object' },
			history: { type: 'array' },
			savedVersions: { type: 'array' },
			alternatives: { type: 'array' },
			activeAlternativeId: { type: 'string' },
			activeSessionId: { type: 'string' }
		}
	});
	tool.declareParams([
		{ name: 'allowAi', label: 'Enable AI Prompt Relay', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Required — the entire flyer is designed by the AI through tool.requestAI.' },
		{ name: 'allowObjectCRUD', label: 'Enable CMS Object CRUD', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Stores chat history in ai-chat-sessions-uniconbaseapps (add it to allowedObjectTypes with role editor, scope instance) and reads the optional CompanyProfile records. Shared memory and photos use the CMS scope-sharing API and do not need any helper object types.' },
		{ name: 'allowExportPdf', label: 'Enable PDF Export', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets Export PDF upload the print-ready HTML to CMS storage and open it for Print - Save as PDF.' },
		{ name: 'allowUpload', label: 'Enable Image Upload', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets the user upload a photo or logo to use in the flyer (Photos tab and Images tab).' },
		{ name: 'allowFileFetch', label: 'Enable Large-file Download', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets the free image search/download free photos and lets PNG/HTML export embed remote photos as data URLs (requestFileBinary). For image search allow hosts commons.wikimedia.org, upload.wikimedia.org and api.openverse.org, or enable Allow All File Fetch Hosts.' },
		{ name: 'allowImageLibrary', label: 'Enable Free Image Search', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Shows the Images tab with free image search in the preview right panel (Wikimedia Commons and Openverse, with Load more). Needs allowFileFetch and the relay hosts allowed. Turn off to keep only folder photos, uploads and pasted image URLs.' },
		{ name: 'allowBinaryUpload', label: 'Enable Binary Upload', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Stores a picked library image in CMS storage (requestUploadBinary) so the flyer keeps a stable CMS URL and PNG export never hits cross-origin limits. Falls back to the image URL when off.' },
		{ name: 'allowAiVision', label: 'Enable AI Vision for Reference Templates', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets the Template button read an uploaded PDF or image flyer with tool.requestAIVision, so the AI can match its layout and colours. The field settings must also turn on AI Vision, browser-side PDF tools (for PDF templates) and Large-file download (for uploaded files).' },
		{ name: 'defaultFormat', label: 'Default Target Format', type: 'text', default: 'whatsapp-status', severity: 'optional', hint: 'Format id selected on first load (default whatsapp-status): whatsapp-status, instagram-post, instagram-portrait, facebook-post, linkedin-post, x-post, a4-poster, a5-flyer, a4-landscape.' },
		{ name: 'brandProfile', label: 'Brand Profile', type: 'text', default: '', severity: 'optional', hint: 'Business name, colours, phone, email, website, socials and tone. Injected into every AI prompt so flyers match your brand.' },
		{ name: 'companyProfileType', label: 'Company Profile Object Type', type: 'text', default: COMPANY_PROFILE_TYPE_DEFAULT, severity: 'optional', hint: 'CMS mainObjectType of the CompanyProfile records to read company details and logos from (default company-profile-uniconbaseapps). Add this allowedObjectTypes entry: { "mainObjectType": "company-profile-uniconbaseapps", "role": "viewer", "scope": "shared", "targetCollection": "private" }. Set to none to disable. The AI receives the company name, contact details, socials and logo asset keys, can place a logo with spec.logo and suggests adding it professionally.' },
		{ name: 'companyProfileScope', label: 'Company Profile Scope', type: 'text', default: 'shared', severity: 'optional', hint: 'Object query scope for the CompanyProfile records (default shared; must match the allowedObjectTypes scope).' },
		{ name: 'companyProfileId', label: 'Company Profile Record Id', type: 'text', default: '', severity: 'optional', hint: 'Optional id of one CompanyProfile object to use when the type has several records. Leave empty to use the first available profile.' },
		{ name: 'systemPromptExtra', label: 'Extra AI Rules', type: 'text', default: '', severity: 'optional', hint: 'Extra house rules appended to the FlyerDirector system prompt (for example: always add a price, never use exclamation marks).' },
		{ name: 'shareScope', label: 'Shared Memory & Photos Scope', type: 'text', default: 'folder', severity: 'optional', hint: 'folder = share memory, photos and previous flyers with every object in the same CMS folder (default); application = share with every object in the same CMS application; none = keep them in this record only. The CMS resolves the scope from the current object and manages the shared data. No helper object types and no allowedObjectTypes entries are needed once the CMS shared-data API (tool.requestSharedData) is available.' }
	]);

	var missing = [];
	if (String(readParamSafe('allowAi', '')) !== 'yes') {
		missing.push({ name: 'allowAi', label: 'Enable AI Prompt Relay', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Set to "yes" to let the AI design flyers.', reason: 'The flyer is designed by the AI through tool.requestAI.' });
	}
	if (String(readParamSafe('allowObjectCRUD', '')) !== 'yes') {
		missing.push({ name: 'allowObjectCRUD', label: 'Enable CMS Object CRUD', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Set to "yes" and add ai-chat-sessions-uniconbaseapps (editor, instance) to allowedObjectTypes.', reason: 'Chat history is stored in ai-chat-sessions-uniconbaseapps.' });
	}
	if (missing.length) {
		tool.reportMissingParams(missing, 'AI Flyer Builder needs the AI relay and CMS object storage enabled before the chat can design flyers.');
	}

	_user = getUserSafe();
	if (!_user) startUserPolling();
	_readOnly = tool.isReadOnly();
	bindEvents();
	resolveInstanceId();

	renderAll();
	lockUI(_readOnly);

	loadSessions(function (sessions) {
		var active = null;
		for (var i = 0; i < sessions.length; i++) if (sessions[i].id === DB.activeSessionId) active = sessions[i];
		if (active) {
			_activeSessionId = active.id;
			var dcb = ((active.productData || {}).data_categoriesBased || {});
			CHAT.messages = sanitizeSessionMessages(dcb.messages || []);
		}
		renderAll();
		persist(true);
	});

	loadSharedScopeWorkspace();
	loadCompanyProfiles();

	tool.onValueChange(function (newValue) {
		var incoming = '';
		try { incoming = JSON.stringify(newValue); } catch (e) { return; }
		if (incoming === _lastStagedJson) return;
		DB = normalizeDB(newValue);
		if (DB.chatCache && DB.chatCache.messages && DB.chatCache.messages.length) CHAT.messages = DB.chatCache.messages.slice();
		renderAll();
		showToast('Flyer updated from another session', 'info');
	});
	tool.onReadonlyChange(function (readOnly) { _readOnly = !!readOnly; lockUI(_readOnly); });
	tool.onUserChange(function (user) {
		_user = user || getUserSafe();
		if (_user) _noIdentity = false;
		lockUI(_readOnly);
	});
});

