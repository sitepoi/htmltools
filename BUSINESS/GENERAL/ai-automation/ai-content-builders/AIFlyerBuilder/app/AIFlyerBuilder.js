/* js build 2026-12-24-01 */
/* ── AI Flyer Builder ──
   Chat-driven flyer studio for WhatsApp, social media and print.
   The user picks a target format, describes the flyer in chat, and the AI
   returns custom HTML and CSS that this tool renders into a pixel-exact
   HTML/CSS flyer. Exports: real PDF built locally as JPEG page images with
   clickable link annotations (no upload), PNG (SVG foreignObject -> canvas)
   and standalone HTML with clickable links. An explicit optional action can
   upload the real PDF to CMS storage and show a shareable link.
   Shared workspace: the CMS shares memory, photos and previous flyers between
   objects in the same folder or application through tool.requestSharedData
   (no helper object types). Saved versions and named alternatives let users
   preserve, restore and compare several designs for the same flyer.
   Built for the UniconHub CMS html-tool system.
────────────────────────────────────────── */

var TOOL_BUILD = '2026-12-24-01';
console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' ...');

var SESSION_TYPE = 'ai-chat-sessions-uniconbaseapps';
var FOLDER_FLYER_SUMMARY_MAX = 24;
var FOLDER_IMAGE_LIST_MAX = 24;
var DB_VERSION = 2;
var PAGE_MAX = 20;
var AUTO_VERSION_MAX = 20;
var AUTO_VERSION_BYTES_MAX = 320000;
var ALTERNATIVE_MAX = 6;
var DESIGN_DIRECTIONS = [
	{ id: 'asymmetric-split', label: 'Asymmetric split', guidance: 'Use a bold asymmetric two-zone split with unequal columns/fractions, one oversized focal typography or image block and one tight supporting panel; make the dividing edge expressive (diagonal, curve, slab or stepped block).' },
	{ id: 'editorial-grid', label: 'Editorial grid', guidance: 'Use an editorial magazine rhythm: strong grid columns, hanging kicker/labels, large display headline crossing columns, inset rules and image/colour blocks that break the grid intentionally.' },
	{ id: 'collage-overlay', label: 'Collage overlay', guidance: 'Use overlapping collage layers: cut-out image cards, colour paper shapes, rotated type labels and shadows with deliberate depth; keep text clear of other text and maintain reading order.' },
	{ id: 'bento-grid', label: 'Bento grid', guidance: 'Use a modular bento grid of differently sized tiles with a strong hero tile, varied tile shapes/radii, bold numerals or micro-labels and one accent tile; avoid equal generic cards.' },
	{ id: 'ticket-pass', label: 'Ticket / pass', guidance: 'Use a ticket, pass or boarding-pass structure: perforation notch, stub column, dashed divider, serial/QR-style graphic, bold price/date block and high-contrast stamp details.' },
	{ id: 'poster-type', label: 'Poster type', guidance: 'Make typography the hero: giant cropped or stacked display letters, outlined or filled word fragments, tight leading, oversized numerals and a minimal supporting grid with one strong accent shape.' },
	{ id: 'magazine-cover', label: 'Magazine cover', guidance: 'Use a magazine-cover composition: masthead-scale title, cover lines, kicker/issue markers, layered image or colour panel, restrained editorial rules and confident negative space.' },
	{ id: 'radial-burst', label: 'Radial burst', guidance: 'Use a radial focal composition: concentric rings, radial rays or a spotlight shape behind the central hook, curved badges and diagonal orbiting labels, while keeping facts readable in clear zones.' },
	{ id: 'framed-corners', label: 'Framed corners', guidance: 'Use a strong frame or edge-to-edge panel with expressive corner accents, offset border shadows, ticket-corner cuts or bracket motifs and an inset content composition with clear breathing room.' },
	{ id: 'diagonal-band', label: 'Diagonal band', guidance: 'Use a dynamic diagonal colour band or clipped ribbon crossing the canvas, with tilted cards, offset shadows and type set along or against the diagonal for energy and motion.' }
];
var SVG_DESIGN_MOTIFS = [
	{ id: 'corner-ornaments', label: 'Corner ornaments / Art Deco brackets', guidance: 'Nested L-brackets, stepped corner cuts and fan shapes around the frame corners or badge corners; build with path, line and circle strokes.' },
	{ id: 'sunburst-rays', label: 'Sunburst / radial rays', guidance: 'A focal star, burst badge or radiating ray pattern behind a date, price or offer; use polygons/lines at even angles around a circle.' },
	{ id: 'halftone-dots', label: 'Halftone / dot matrix', guidance: 'A pattern of circles that shrink or grow across a panel for retro print texture; use a pattern fill with clipped shapes.' },
	{ id: 'topographic-waves', label: 'Topographic / contour waves', guidance: 'Stacked smooth curved paths as a decorative landscape or flowing background; keep strokes light behind content.' },
	{ id: 'geometric-textures', label: 'Diagonal stripes / checker / grid textures', guidance: 'Pattern fills with diagonal lines, checker squares or architectural grids clipped to bands, badges and image masks.' },
	{ id: 'ticket-edges', label: 'Ticket notches / perforation / stamp edges', guidance: 'Cut-out circles, dashed tracks, zig-zag stamp edges and perforation dots on tickets, coupons and pass panels.' },
	{ id: 'ribbons-badges', label: 'Ribbon / banner / laurel badge', guidance: 'Folded ribbon tails, curved banner paths, laurel branches and award seals for prices, dates and labels.' },
	{ id: 'ornamental-frames', label: 'Ornamental frames', guidance: 'Double-line frames, arches, corner brackets, label cartouches and decorative rules around content groups.' },
	{ id: 'bauhaus-mosaic', label: 'Bauhaus / geometric mosaic tiles', guidance: 'Quarter circles, triangles, semicircles, stripes and blocks in a bold modular mosaic using the palette accents.' },
	{ id: 'marker-arrows', label: 'Hand-drawn arrows / underlines / markers', guidance: 'Curved arrows, sketched underlines, marker strokes and callout pointers using path and marker-end; use sparingly to direct the eye.' },
	{ id: 'icon-badges', label: 'Icon badges and pictograms', guidance: 'Small vector icons inside circles or rounded squares: star, map pin, clock, calendar, ticket, mail, phone, cup, leaf, spark, heart, music note, trophy.' },
	{ id: 'organic-blobs', label: 'Organic blobs / wave dividers / arches', guidance: 'Fluid path blobs, wave section dividers and arch windows with palette gradients or masks for a softer editorial mood.' },
	{ id: 'isometric-grid', label: 'Isometric cubes / perspective grid', guidance: 'Polygons forming cubes, stairs or a perspective floor grid for modern tech, event or architectural themes.' },
	{ id: 'grain-duotone', label: 'Paper grain / noise / duotone texture', guidance: 'Use subtle feTurbulence noise overlays or feColorMatrix duotone treatments on decorative panels and image overlays at low opacity; keep the filter footprint small and the text clean.' },
	{ id: 'photo-corner-marks', label: 'Photo corner marks / crop brackets / tape tabs', guidance: 'L-shaped crop marks, photo corners, tape tabs or bracket frames around an image; build with simple lines, paths and rotated rectangles.' },
	{ id: 'stamp-frames', label: 'Scalloped stamp edges / postmark rings', guidance: 'Perforated stamp edges, wavy borders, circular postmarks and cancellation lines for travel, mail, heritage and announcement layouts; use circles, dashed strokes and repeating path motifs.' },
	{ id: 'arch-frames', label: 'Arch windows / keyhole shapes / mirrored panels', guidance: 'Rounded arch openings, keyhole cut-outs and split or mirrored panels as photo masks and frame overlays; use path curves and clipPath/mask references.' },
	{ id: 'paper-tape-strips', label: 'Paper tape / torn paper strips / brush swashes', guidance: 'Torn-paper bands, masking-tape strips, paint swashes and marker scribbles to collage photos and panels together; keep them behind text and use palette variables.' }
];
var TEXT_EFFECT_CATALOG = [
	{ id: 'creative-bold', mood: 'Creative / bold / sale / sport', fonts: 'Archivo Black + Inter; Anton + Barlow Condensed; Bebas Neue + Manrope; Titan One + Quicksand', effects: 'Hard offset shadow, outlined display word with paint-order, accent highlight slab with box-decoration-break, rotated label, condensed uppercase stack, thick marker underline', recipe: 'h1 { font-family: "Anton", sans-serif; text-transform: uppercase; line-height: .98; } .accent-word { color: var(--accent); -webkit-text-stroke: calc(var(--u) * .35) var(--ink); paint-order: stroke fill; } .highlight { background: var(--accent); color: var(--on-accent); padding: 0 calc(var(--u) * .6); box-decoration-break: clone; } .sticker { transform: rotate(-4deg); box-shadow: calc(var(--u) * .7) calc(var(--u) * .7) 0 var(--ink); }' },
	{ id: 'stylish-premium', mood: 'Stylish / premium / luxury / beauty', fonts: 'Playfair Display + Inter; Cormorant Garamond + Manrope; Cinzel + Lato; Abril Fatface + DM Sans', effects: 'Gradient serif word, italic accent, wide-tracked uppercase kicker, hairline double rule, soft glow on dark backgrounds, subtle embossed shadow', recipe: 'h1 { font-family: "Playfair Display", serif; font-weight: 700; } .accent { font-style: italic; font-weight: 400; color: var(--accent); } .kicker { text-transform: uppercase; letter-spacing: .24em; font-size: calc(var(--u) * 2.8); } .gradient-word { background: linear-gradient(100deg, var(--accent), var(--accent2)); -webkit-background-clip: text; background-clip: text; color: transparent; }' },
	{ id: 'calm-elegant', mood: 'Calm / wellness / education / community', fonts: 'Fraunces + Source Sans 3; Cormorant Garamond + Lato; Lora + Inter; DM Serif Text + Nunito Sans', effects: 'Airy letter spacing, one muted accent word, gentle SVG arc underline, soft panel watermark, low-contrast embossed card, generous line-height', recipe: 'h1 { font-family: "Fraunces", Georgia, serif; font-weight: 600; line-height: 1.08; } .soft { color: var(--accent); font-style: italic; } .note { line-height: 1.35; letter-spacing: .01em; }' },
	{ id: 'editorial-magazine', mood: 'Editorial / magazine / museum / cultural', fonts: 'DM Serif Display + Inter; Instrument Serif + Work Sans; Fraunces + DM Sans', effects: 'High-contrast serif, hanging drop cap, thin rules, mono uppercase labels, italic accent phrase, tight display leading with clear separate lines', recipe: 'h1 { font-family: "Instrument Serif", Georgia, serif; line-height: 1.02; } .dropcap::first-letter { font-size: 2.8em; float: left; line-height: .8; padding-right: calc(var(--u) * .8); color: var(--accent); } .label { font-family: "JetBrains Mono", monospace; text-transform: uppercase; letter-spacing: .14em; }' },
	{ id: 'playful-community', mood: 'Playful / kids / food / festival', fonts: 'Bungee + Nunito Sans; Titan One + Quicksand; Caveat + Inter; Permanent Marker + Poppins', effects: 'Bouncy rotated badges, two-tone highlight, thick rounded outline, hand-drawn underline, offset sticker shadow, dotted border, playful color blocking', recipe: 'h1 { font-family: "Bungee", sans-serif; text-shadow: calc(var(--u) * .5) calc(var(--u) * .5) 0 var(--accent2); } .badge { transform: rotate(3deg); border: calc(var(--u) * .4) solid var(--ink); box-shadow: calc(var(--u) * .7) calc(var(--u) * .7) 0 var(--accent); }' },
	{ id: 'tech-modern', mood: 'Tech / modern / fitness / conference / night event', fonts: 'Space Grotesk + Inter; Syne + DM Sans; Orbitron + Roboto Mono; Chakra Petch + Barlow', effects: 'Mono uppercase micro labels, neon glow on dark only, gradient sheen text, clipped corner tags, vertical side label, numeric callouts, grid or scanline overlay', recipe: '.mono-label { font-family: "Roboto Mono", monospace; text-transform: uppercase; letter-spacing: .16em; } .neon { text-shadow: 0 0 calc(var(--u) * 1.2) var(--accent); } .vertical { writing-mode: vertical-rl; text-transform: uppercase; letter-spacing: .2em; }' },
	{ id: 'print-poster', mood: 'Print / poster / bold announcement', fonts: 'Anton + Inter; Bebas Neue + Source Sans 3; Archivo Black + DM Sans; Alfa Slab One + Barlow', effects: 'Giant condensed stacked heading, outlined or filled word, halftone shadow, stamp or ticket label, diagonal ribbon, oversized numeral, high-contrast rules', recipe: 'h1 { font-family: "Bebas Neue", sans-serif; font-size: calc(var(--u) * 15); line-height: .92; text-transform: uppercase; } .outlined { color: transparent; -webkit-text-stroke: calc(var(--u) * .45) var(--accent); paint-order: stroke fill; }' }
];
var BLOCK_EFFECT_CATALOG = [
	{ id: 'layered-shadow-card', label: 'Layered depth / sticker card', guidance: 'Hard offset shadow plus soft ambient shadow and a crisp border; works for tickets, price tags and bold cards.', recipe: 'box-shadow: 0 calc(var(--u) * 1.2) 0 var(--ink), 0 calc(var(--u) * 2.4) calc(var(--u) * 3) rgba(0, 0, 0, .18);' },
	{ id: 'glass-panel', label: 'Glass / frosted panel', guidance: 'Semi-opaque fill fallback plus backdrop blur and a light border; use on a few overlapping panels and keep text contrast strong.', recipe: 'background: rgba(255, 255, 255, .14); backdrop-filter: blur(calc(var(--u) * 1.4)); border: 1px solid rgba(255, 255, 255, .35);' },
	{ id: 'cut-corner-ticket', label: 'Cut-corner / ticket pass', guidance: 'Clipped polygon corners with a dashed divider, perforation dots or stub column; wrap borders in an outer layer because clip-path clips borders.', recipe: 'clip-path: polygon(0 0, calc(100% - var(--cut)) 0, 100% var(--cut), 100% 100%, var(--cut) 100%, 0 calc(100% - var(--cut)));' },
	{ id: 'gradient-mesh', label: 'Gradient mesh / duotone panel', guidance: 'Layer two or three radial gradients over a linear base in palette colours; keep content contrast high and avoid muddy rainbow mixes.', recipe: 'background: radial-gradient(circle at 15% 20%, var(--accent2), transparent 42%), radial-gradient(circle at 85% 15%, var(--accent), transparent 46%), linear-gradient(135deg, var(--deep), var(--bg));' },
	{ id: 'halftone-grain', label: 'Halftone dots / paper grain', guidance: 'Radial-gradient dot patterns or SVG pattern dots for print texture; subtle feTurbulence noise overlay at low opacity; keep decorative layers behind content.', recipe: 'background-image: radial-gradient(var(--accent) calc(var(--u) * .22), transparent calc(var(--u) * .26)); background-size: calc(var(--u) * 2) calc(var(--u) * 2);' },
	{ id: 'ribbon-corner-fold', label: 'Ribbon tab / folded corner / bracket frame', guidance: 'Pseudo-elements with content: "" create folded corners, ribbon tabs, tape strips and corner brackets; use pointer-events: none and keep shapes behind text.', recipe: '.corner::after { content: ""; position: absolute; width: calc(var(--u) * 6); height: calc(var(--u) * 6); border-right: calc(var(--u) * .5) solid var(--accent); border-bottom: calc(var(--u) * .5) solid var(--accent); right: 0; bottom: 0; }' },
	{ id: 'double-frame', label: 'Double rule / inset frame / Art Deco corners', guidance: 'Border plus offset outline or inset shadow for editorial frames, certificates and menu panels.', recipe: 'border: calc(var(--u) * .3) solid var(--accent); outline: calc(var(--u) * .18) solid var(--line); outline-offset: calc(var(--u) * -1.2);' },
	{ id: 'soft-embossed-panel', label: 'Soft embossed / calm panel', guidance: 'Low-contrast gradient, inset top highlight, diffuse shadow and generous radius; suitable for wellness, education and calm layouts.', recipe: 'background: linear-gradient(160deg, var(--panel), var(--soft)); box-shadow: inset 0 calc(var(--u) * .3) 0 rgba(255, 255, 255, .55), 0 calc(var(--u) * 1.4) calc(var(--u) * 3.2) rgba(15, 23, 42, .12); border-radius: calc(var(--u) * 3);' },
	{ id: 'split-angled-panel', label: 'Split / angled / overlapping panel', guidance: 'Angled clip-path, asymmetric border radius and rotated accent slabs behind cards; keep text inside the safe inner padding.', recipe: 'border-radius: calc(var(--u) * 4) calc(var(--u) * .8) calc(var(--u) * 4) calc(var(--u) * .8);' },
	{ id: 'neon-scanline-panel', label: 'Glow / grid / scanline tech panel', guidance: 'Thin repeated grid lines, glowing borders on dark backgrounds and mono captions; use sparingly for tech, gym and night events.', recipe: 'background-image: linear-gradient(rgba(255, 255, 255, .06) 1px, transparent 1px); background-size: 100% calc(var(--u) * 1.4); border: 1px solid rgba(255, 255, 255, .25);' }
];

var IMAGE_EFFECT_CATALOG = [
	{ id: 'arch-window', label: 'Arch / tombstone window', guidance: 'Tall rounded arch top with square bottom corners, an offset frame and soft shadow; ideal for portraits, venues, food and editorial covers.', recipe: '.arch-photo { position: relative; overflow: hidden; border-radius: calc(var(--u) * 18) calc(var(--u) * 18) calc(var(--u) * 1.5) calc(var(--u) * 1.5); border: calc(var(--u) * .45) solid var(--panel); box-shadow: 0 calc(var(--u) * 1.2) calc(var(--u) * 3) rgba(0, 0, 0, .18); } .arch-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }' },
	{ id: 'polaroid-tape', label: 'Polaroid / taped snapshot', guidance: 'Instant-photo frame with a thick caption band, slight rotation, offset shadow and tape strip pseudo-element; overlap a second snapshot for collage energy.', recipe: '.snap-photo { position: relative; padding: calc(var(--u) * 1.1) calc(var(--u) * 1.1) calc(var(--u) * 4.6); background: var(--panel); box-shadow: 0 calc(var(--u) * 1.4) calc(var(--u) * 3) rgba(0, 0, 0, .22); transform: rotate(-3deg); } .snap-photo img { width: 100%; height: 100%; object-fit: cover; display: block; } .snap-photo::before { content: ""; position: absolute; top: calc(var(--u) * -1.3); left: 50%; width: calc(var(--u) * 10); height: calc(var(--u) * 2.5); background: var(--accent); opacity: .5; transform: translateX(-50%) rotate(2deg); }' },
	{ id: 'duotone-blend', label: 'Duotone / gradient blend overlay', guidance: 'Wrap the photo and add a palette gradient pseudo-element with mix-blend-mode or filter grayscale plus contrast for a striking two-tone editorial image; keep faces and key detail readable.', recipe: '.duotone-photo { position: relative; overflow: hidden; background: var(--deep); } .duotone-photo img { width: 100%; height: 100%; object-fit: cover; display: block; filter: grayscale(1) contrast(1.12); } .duotone-photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(135deg, var(--accent), var(--accent2)); mix-blend-mode: color; opacity: .68; pointer-events: none; }' },
	{ id: 'blob-mask', label: 'Organic blob / scalloped mask', guidance: 'Soft organic blob or wavy mask frames for wellness, food and playful brands; expose the palette background around the photo and keep the subject centred.', recipe: '.blob-photo { overflow: hidden; border-radius: 58% 42% 55% 45% / 44% 52% 48% 56%; box-shadow: 0 calc(var(--u) * 1.2) calc(var(--u) * 3) rgba(0, 0, 0, .18); } .blob-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }' },
	{ id: 'sticker-cutout', label: 'Cut-out sticker / hard offset outline', guidance: 'Thick panel border, hard offset shadow and slight tilt make the photo feel like a sticker; pair with a rotated badge or tape tab.', recipe: '.sticker-photo { overflow: hidden; border: calc(var(--u) * .9) solid var(--panel); border-radius: calc(var(--u) * 2); box-shadow: calc(var(--u) * 1.1) calc(var(--u) * 1.1) 0 var(--accent), calc(var(--u) * 1.8) calc(var(--u) * 1.8) 0 var(--ink); transform: rotate(2deg); background: var(--panel); } .sticker-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }' },
	{ id: 'stamp-edge', label: 'Postage stamp / perforated edge', guidance: 'Perforated stamp frame with dashed inner border and postmark badge; good for travel, heritage, mail and announcement themes.', recipe: '.stamp-photo { position: relative; padding: calc(var(--u) * 1.2); background: var(--panel); border: calc(var(--u) * .3) dashed var(--accent); box-shadow: 0 calc(var(--u) * .8) calc(var(--u) * 2.4) rgba(0, 0, 0, .16); } .stamp-photo img { width: 100%; height: 100%; object-fit: cover; display: block; } .stamp-photo::after { content: ""; position: absolute; right: calc(var(--u) * -1.4); bottom: calc(var(--u) * 2); width: calc(var(--u) * 8); height: calc(var(--u) * 8); border: calc(var(--u) * .35) solid var(--accent2); border-radius: 50%; opacity: .7; }' },
	{ id: 'gallery-frame', label: 'Editorial offset frame / accent rail', guidance: 'Layered gallery frame with double outline, soft offset shadow and a vertical accent rail or caption chip; magazine and exhibition feel.', recipe: '.gallery-photo { position: relative; padding: calc(var(--u) * 1.2); background: var(--panel); box-shadow: 0 0 0 calc(var(--u) * .3) var(--panel), 0 0 0 calc(var(--u) * .65) var(--accent), calc(var(--u) * 1.5) calc(var(--u) * 1.5) 0 var(--soft); } .gallery-photo::before { content: ""; position: absolute; left: calc(var(--u) * -1.6); top: calc(var(--u) * 4); width: calc(var(--u) * .9); height: calc(var(--u) * 18); background: var(--accent2); } .gallery-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }' },
	{ id: 'circle-medallion', label: 'Circle / oval medallion with ring', guidance: 'Circular or oval portrait crop with double ring border, badge and soft shadow for speakers, chefs, artists and award features.', recipe: '.medallion-photo { overflow: hidden; aspect-ratio: 1; border-radius: 50%; border: calc(var(--u) * .8) solid var(--panel); box-shadow: 0 0 0 calc(var(--u) * .45) var(--accent), 0 calc(var(--u) * 1) calc(var(--u) * 2.8) rgba(0, 0, 0, .2); } .medallion-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }' },
	{ id: 'diagonal-clip', label: 'Diagonal / clipped hero panel', guidance: 'Cut the photo with a diagonal clip-path and overlap a colour band or label for dynamic sport, event and sale layouts; keep faces inside the clip.', recipe: '.diag-photo { overflow: hidden; clip-path: polygon(0 0, 100% 0, 100% 84%, 0 100%); } .diag-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }' },
	{ id: 'fade-mask', label: 'Gradient fade / mask reveal', guidance: 'Fade one or more edges into the background with mask-image so the photo blends into a colour panel or headline zone; include an overlay fallback for older print pipelines.', recipe: '.fade-photo { position: relative; overflow: hidden; } .fade-photo img { width: 100%; height: 100%; object-fit: cover; display: block; -webkit-mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 1) 55%, rgba(0, 0, 0, 0) 100%); mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 1) 55%, rgba(0, 0, 0, 0) 100%); }' },
	{ id: 'perspective-tilt', label: '3D tilt / floating print', guidance: 'Photo card with perspective rotateY/rotateX and layered shadow like a floating print; keep copy outside the transformed box so text stays sharp.', recipe: '.tilt-photo { overflow: hidden; transform: perspective(calc(var(--u) * 90)) rotateY(-8deg) rotateX(3deg); border: calc(var(--u) * .5) solid var(--panel); box-shadow: calc(var(--u) * 1.8) calc(var(--u) * 2.2) calc(var(--u) * 4) rgba(0, 0, 0, .24); } .tilt-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }' },
	{ id: 'film-strip', label: 'Film strip / contact sheet', guidance: 'Black film-strip border with sprocket holes or a contact-sheet grid of two to four photo tiles; works for retrospectives, cinema, travel and photo recaps.', recipe: '.film-photo { position: relative; padding: calc(var(--u) * 2.2) calc(var(--u) * 1.1); background: var(--deep); } .film-photo img { width: 100%; height: 100%; object-fit: cover; display: block; } .film-photo::before, .film-photo::after { content: ""; position: absolute; left: 0; right: 0; height: calc(var(--u) * 1.4); background: repeating-linear-gradient(90deg, transparent 0 calc(var(--u) * 1.2), var(--panel) calc(var(--u) * 1.2) calc(var(--u) * 1.9)); } .film-photo::before { top: 0; } .film-photo::after { bottom: 0; }' },
	{ id: 'crop-frame', label: 'Crop marks / corner brackets / caption ribbon', guidance: 'Thin L-shaped crop marks, brackets or tape strips at the photo corners plus a small caption ribbon or chip; matches gallery, editorial and magazine layouts.', recipe: '.crop-photo { position: relative; overflow: visible; } .crop-photo::before, .crop-photo::after { content: ""; position: absolute; width: calc(var(--u) * 7); height: calc(var(--u) * 7); border-color: var(--panel); border-style: solid; pointer-events: none; } .crop-photo::before { left: calc(var(--u) * -1.2); top: calc(var(--u) * -1.2); border-width: calc(var(--u) * .45) 0 0 calc(var(--u) * .45); } .crop-photo::after { right: calc(var(--u) * -1.2); bottom: calc(var(--u) * -1.2); border-width: 0 calc(var(--u) * .45) calc(var(--u) * .45) 0; }' },
	{ id: 'halftone-overlay', label: 'Halftone / newsprint / grain overlay', guidance: 'Dotted halftone pattern or subtle grain overlay with mix-blend-mode over the photo; keep faces readable and combine with a solid caption plate when text is needed.', recipe: '.halftone-photo { position: relative; overflow: hidden; } .halftone-photo::after { content: ""; position: absolute; inset: 0; background-image: radial-gradient(rgba(0, 0, 0, .5) calc(var(--u) * .18), transparent calc(var(--u) * .22)); background-size: calc(var(--u) * 1.1) calc(var(--u) * 1.1); mix-blend-mode: multiply; opacity: .42; pointer-events: none; }' }
];
var DESIGN_UNDO_STEP_MAX = 30;
var SESSION_MESSAGE_SOFT_LIMIT = 500;
var EXPORT_IMAGE_MAX_BYTES = 8000000;
var EXPORT_IMAGE_RETRY_MAX_BYTES = 16000000;
var EXPORT_IMAGE_FETCH_TIMEOUT_MS = 45000;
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
   Every design uses --u = 1% of the flyer width, so one layout scales exactly.
   A4 poster is the default format and is designed mobile-first: it must read
   clearly on a 390 px phone at full width without zoom as well as on paper. */
var DEFAULT_FORMAT_ID = 'a4-poster';
var FORMATS = [
	{ id: 'a4-poster', name: 'A4 poster', hint: '210 × 297 mm · print', w: 794, h: 1123, kind: 'print', mobileReadable: true, pageSize: '210mm 297mm', pw: 210, ph: 297, wordBudget: 85,
		guidance: 'Default format and mobile-first print poster. A4 printed poster (210 x 297 mm) that must also read clearly on a phone at full width without zoom: use a single-column vertical reading path with a bold headline 8u or larger, one short subline, at most 3 short points, 3 facts, one call to action and a short footer. Keep the copy under about 85 words so every text line stays large: body, points, facts and CTA at least 3.5u; labels, kicker, badges and footer at least 3.1u. Never use dense side-by-side columns, multi-column grids, cramped tables or tiny labels.' },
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
	{ id: 'a5-flyer', name: 'A5 flyer', hint: '148 × 210 mm · print', w: 559, h: 794, kind: 'print', pageSize: '148mm 210mm', pw: 148, ph: 210, wordBudget: 100,
		guidance: 'A5 printed flyer (148 x 210 mm) handed to people at close range. Hero headline, up to 3 points, facts, contacts. Around 60-80 words.' },
	{ id: 'a4-landscape', name: 'A4 landscape', hint: '297 × 210 mm · print', w: 1123, h: 794, kind: 'print', pageSize: '297mm 210mm', pw: 297, ph: 210, wordBudget: 80,
		guidance: 'A4 landscape (297 x 210 mm) for notice boards and screens: wide banner layout. 45-60 words, large clear type.' }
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
	mono: { name: 'Mono', use: 'off-white + black + red. Minimal, editorial, professional, urgent.', bg: '#FAFAF9', ink: '#18181B', muted: '#5F5F68', accent: '#18181B', onAccent: '#FFFFFF', accent2: '#DC2626', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#EFEFEE', line: '#DDDDDA', deep: '#09090B' },
	terracotta: { name: 'Terracotta', use: 'warm clay + deep navy + cream. Craft, artisan markets, pottery, heritage and Mediterranean subjects.', bg: '#FDF6F0', ink: '#2B1A14', muted: '#7C5A4B', accent: '#B45309', onAccent: '#FFFFFF', accent2: '#1E3A8A', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#FBE7DA', line: '#EBC9B5', deep: '#7C2D12' },
	sage: { name: 'Sage', use: 'soft sage + olive + terracotta. Wellness, garden, botanical, spa, sustainable and slow-living events.', bg: '#F4F7F2', ink: '#17231A', muted: '#56685A', accent: '#3F6212', onAccent: '#FFFFFF', accent2: '#C2410C', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#E3EDDF', line: '#C8D8C2', deep: '#365314' },
	harbor: { name: 'Harbor', use: 'sand + classic navy + coral. Coastal, marina, seaside, nautical and travel events.', bg: '#FBF7F0', ink: '#10233E', muted: '#5B6675', accent: '#1E3A8A', onAccent: '#FFFFFF', accent2: '#F97316', onAccent2: '#1A1300', panel: '#FFFFFF', soft: '#E8EEF8', line: '#CBD8EA', deep: '#0F2A4A' },
	plum: { name: 'Plum', use: 'plum + rose + blush. Wine, theatre, opera, boutique arts and beauty events.', bg: '#FAF4F7', ink: '#2E1024', muted: '#75586B', accent: '#86198F', onAccent: '#FFFFFF', accent2: '#E11D48', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#F5DCEC', line: '#E7C3D9', deep: '#4A044E' },
	'clear-sky': { name: 'Clear Sky', use: 'airy cyan + sunshine amber + white. Spring events, kids parties, fresh starts and open days.', bg: '#F2FBFF', ink: '#0B2B3C', muted: '#4A6C7D', accent: '#0E7490', onAccent: '#FFFFFF', accent2: '#F59E0B', onAccent2: '#1A1300', panel: '#FFFFFF', soft: '#DDF5FC', line: '#BCE5F1', deep: '#155E75' },
	espresso: { name: 'Espresso', use: 'roast brown + caramel + cream. Cozy coffee shops, autumn menus, evening dining and candlelit events.', bg: '#1A120D', ink: '#FBF4E8', muted: '#CBB59D', accent: '#D97706', onAccent: '#1A120D', accent2: '#FBBF24', onAccent2: '#1A1404', panel: '#271B14', soft: '#32241A', line: '#4A3527', deep: '#0F0A07' },
	emerald: { name: 'Emerald', use: 'emerald + blush pink + ivory. Weddings, floral, luxury garden and fresh lifestyle brands.', bg: '#F3FBF7', ink: '#06281E', muted: '#426A5C', accent: '#047857', onAccent: '#FFFFFF', accent2: '#DB2777', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#D7F3E6', line: '#B7E4D2', deep: '#064E3B' },
	tropical: { name: 'Tropical', use: 'turquoise + mango + palm. Resort, island, beach party, summer festival and food events.', bg: '#F0FDFA', ink: '#083344', muted: '#456A70', accent: '#0F766E', onAccent: '#FFFFFF', accent2: '#F97316', onAccent2: '#1A1300', panel: '#FFFFFF', soft: '#D7F7F1', line: '#B4EAE0', deep: '#115E59' },
	burgundy: { name: 'Burgundy', use: 'deep wine + rose + gold. Theatre, wine bars, gala evenings, Valentine and luxury dining.', bg: '#1B0A10', ink: '#FDF2F5', muted: '#C9A4AE', accent: '#FB7185', onAccent: '#2A0812', accent2: '#FBBF24', onAccent2: '#1A1404', panel: '#2A111A', soft: '#3B1622', line: '#5A2435', deep: '#0D0407' },
	cobalt: { name: 'Cobalt', use: 'cobalt blue + signal red + warm white. Sport leagues, ceremonies, bold corporate and announcements.', bg: '#F5F7FF', ink: '#101A3A', muted: '#4D5B85', accent: '#1D4ED8', onAccent: '#FFFFFF', accent2: '#DC2626', onAccent2: '#FFFFFF', panel: '#FFFFFF', soft: '#E1E9FF', line: '#C0D1FA', deep: '#172554' }
};
var PALETTE_IDS = Object.keys(PALETTES);
var DARK_PALETTE_IDS = { midnight: 1, gold: 1, espresso: 1, burgundy: 1 };
var LIGHT_SUBJECT_PALETTE_RULES = [
	{ palette: 'sage', pattern: /\b(garden(?:ing)?|botanical|spa|wellness|yoga|eco|sustainable|slow\s*living)\b/i },
	{ palette: 'forest', pattern: /\b(seminar|workshop|class|course|lecture|training|school|college|university|student|teacher|education|learning|study|tutorial|nature|outdoor|eco|garden|farm|wellness|yoga|retreat|hike|environment)\b/i },
	{ palette: 'terracotta', pattern: /\b(craft|crafts|artisan|pottery|ceramic|ceramics|farmers?\s*market|heritage|mediterranean)\b/i },
	{ palette: 'harbor', pattern: /\b(coast|coastal|seaside|harbor|harbour|marina|nautical|beach\s*house)\b/i },
	{ palette: 'ocean', pattern: /\b(conference|summit|symposium|webinar|business|professional|corporate|company|agency|finance|bank|legal|law|consult|health|medical|clinic|hospital|doctor|dental|therapy|science|technology|tech|software|startup|travel|tourism|hotel|flight)\b/i },
	{ palette: 'cobalt', pattern: /\b(sport|sports|league|tournament|match|race|marathon|graduation|ceremony)\b/i },
	{ palette: 'emerald', pattern: /\b(wedding|bridal|floral|florist|garden\s*party|romantic)\b/i },
	{ palette: 'plum', pattern: /\b(wine(?:\s*(?:tasting|bar|tour))?|winery|theatre|theater|opera|ballet|jazz\s*lounge)\b/i },
	{ palette: 'tropical', pattern: /\b(tropical|resort|luau|island|beach\s*party|summer\s*festival)\b/i },
	{ palette: 'berry', pattern: /\b(beauty|cosmetic|skincare|spa|boutique|fashion|bridal|wedding|jewelry|salon|makeup)\b/i },
	{ palette: 'coral', pattern: /\b(sale|discount|offer|promo|deal|fitness|gym|workout|sport|sports|run|race|tournament|match|dance|energetic|launch|black\s*friday)\b/i },
	{ palette: 'violet', pattern: /\b(art|artist|design|creative|music|concert|band|festival|party|nightlife|theatre|theater|film|movie|poetry|exhibition|gallery|museum|dj)\b/i },
	{ palette: 'clear-sky', pattern: /\b(spring|fresh\s*start|open\s*day|kids\s*party)\b/i },
	{ palette: 'sunrise', pattern: /\b(food|restaurant|cafe|coffee|bakery|menu|tasting|breakfast|lunch|dinner|market|community|family|charity|volunteer|church|temple|mosque|neighborhood|fair|festival|kids|children|picnic|brunch)\b/i },
	{ palette: 'mono', pattern: /\b(editorial|minimal|monochrome|black\s*and\s*white|newspaper|magazine|urgent|notice|official|report|legal\s*notice)\b/i }
];
function subjectRequestsDarkPalette(text) {
	return /\b(dark[a-z]*|midnight|night[a-z]*|evening|after\s*dark|neon|gala|black\s*tie|black\s+(?:background|bg|theme|palette|design)|luxury|gold|halloween|nightclub|starry|starlight|glow[a-z]*|cozy|cosy|autumn|espresso|roast|candlelit|wine(?:\s*bar)?|winery|theatre|theater|opera|ballet|jazz|date\s*night|burgundy)\b/i.test(String(text || ''));
}
function suggestPaletteForSubject(text) {
	var value = String(text || '');
	if (!value.trim()) return '';
	if (subjectRequestsDarkPalette(value)) {
		if (/\b(gold|luxury|gala|black\s*tie|elegant|dining|award)\b/i.test(value)) return 'gold';
		if (/\b(wine|burgundy|winery|theatre|theater|opera|ballet|jazz|date\s*night|candlelit)\b/i.test(value)) return 'burgundy';
		if (/\b(espresso|coffee|roast|cozy|cosy|autumn)\b/i.test(value)) return 'espresso';
		return 'midnight';
	}
	for (var i = 0; i < LIGHT_SUBJECT_PALETTE_RULES.length; i++) {
		if (LIGHT_SUBJECT_PALETTE_RULES[i].pattern.test(value)) return LIGHT_SUBJECT_PALETTE_RULES[i].palette;
	}
	return '';
}
function suggestPaletteForUserText(extraText) {
	var userText = String(extraText || '').trim();
	var direct = suggestPaletteForSubject(userText);
	if (direct) return direct;
	var memory = (_sharedScope && _sharedScope.memory) || (DB && DB.localMemory) || {};
	return suggestPaletteForSubject(memory.subject || '');
}
var FREE_QUICK_STYLES = [
	{ id: 'highlight', label: 'Highlighted band', guidance: 'highlight the text with an accent background band and contrasting readable text', css: 'background: var(--accent) !important; color: var(--on-accent) !important; padding: calc(var(--u) * .55) calc(var(--u) * 1.3) !important; border-radius: calc(var(--u) * .7) !important; display: inline-block !important;' },
	{ id: 'outline', label: 'Outlined card', guidance: 'wrap the element in an outlined card with border, padding and rounded corners', css: 'border: calc(var(--u) * .2) solid var(--accent) !important; padding: calc(var(--u) * 1) calc(var(--u) * 1.3) !important; border-radius: calc(var(--u) * 1) !important;' },
	{ id: 'pill', label: 'Pill badge', guidance: 'restyle the element as a compact pill badge with a solid accent background', css: 'background: var(--accent) !important; color: var(--on-accent) !important; padding: calc(var(--u) * .5) calc(var(--u) * 1.5) !important; border-radius: 999px !important; display: inline-block !important;' },
	{ id: 'minimal', label: 'Minimal clean', guidance: 'simplify the element to clean minimal typography with generous whitespace', css: 'background: transparent !important; border: 0 !important; box-shadow: none !important; text-decoration: none !important; letter-spacing: 0 !important;' },
	{ id: 'uppercase', label: 'Uppercase label', guidance: 'style the element as a small uppercase tracked label', css: 'text-transform: uppercase !important; letter-spacing: .12em !important; font-weight: 800 !important;' }
];

/* ══ Google Fonts catalog ══ */
/* Any valid Google Fonts family name is accepted in free-design CSS font-family declarations.
   The catalog below is prompt guidance and fallback classification only - it is not a hard limit. */
var GOOGLE_FONTS_CSS_ENDPOINT = 'https://fonts.googleapis.com/css';
var GOOGLE_FONT_CSS_WEIGHTS = '400,700,900';
var GOOGLE_FONT_MAX_CSS_BYTES = 620000;
var GOOGLE_FONT_MAX_FILE_BYTES = 2500000;
var GOOGLE_FONT_MAX_FILES_PER_FAMILY = 12;
var GOOGLE_FONT_MAX_ACTUAL_CHARACTERS = 220;
var GOOGLE_FONT_CATALOG = {
	sans: ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Raleway', 'Nunito Sans', 'Work Sans', 'DM Sans', 'Manrope', 'Plus Jakarta Sans', 'Outfit', 'Figtree', 'Sora', 'Space Grotesk', 'Barlow', 'Barlow Condensed', 'Public Sans', 'Source Sans 3', 'Noto Sans', 'Rubik', 'Karla', 'Quicksand', 'Josefin Sans', 'Lexend', 'Urbanist', 'Mulish', 'Fira Sans', 'IBM Plex Sans', 'Libre Franklin', 'Red Hat Display', 'Albert Sans', 'Syne', 'Onest', 'Gabarito'],
	serif: ['Playfair Display', 'Merriweather', 'Lora', 'Libre Baskerville', 'Cormorant Garamond', 'EB Garamond', 'Crimson Pro', 'Spectral', 'Source Serif 4', 'Noto Serif', 'PT Serif', 'Bitter', 'DM Serif Display', 'DM Serif Text', 'Bodoni Moda', 'Fraunces', 'Newsreader', 'Instrument Serif', 'Young Serif', 'Gloock', 'Zilla Slab', 'Abril Fatface', 'Cinzel', 'Marcellus', 'Libre Caslon Text'],
	display: ['Bebas Neue', 'Anton', 'Oswald', 'Archivo Black', 'Teko', 'Alfa Slab One', 'Righteous', 'Lobster', 'Bungee', 'Bricolage Grotesque', 'Staatliches', 'League Spartan', 'Monoton', 'Rubik Mono One', 'Chakra Petch', 'Passion One', 'Audiowide', 'Orbitron', 'Russo One', 'Black Ops One', 'Titan One', 'Lilita One'],
	handwriting: ['Caveat', 'Pacifico', 'Dancing Script', 'Great Vibes', 'Satisfy', 'Shadows Into Light', 'Amatic SC', 'Kalam', 'Sacramento', 'Allura', 'Gloria Hallelujah', 'Indie Flower', 'Permanent Marker', 'Grand Hotel', 'Parisienne', 'Yellowtail'],
	mono: ['JetBrains Mono', 'Fira Code', 'IBM Plex Mono', 'Source Code Pro', 'Space Mono', 'Roboto Mono', 'Courier Prime', 'DM Mono', 'Share Tech Mono', 'Azeret Mono']
};
var GOOGLE_FONT_CATEGORY_BY_NAME = {};
Object.keys(GOOGLE_FONT_CATALOG).forEach(function (category) {
	GOOGLE_FONT_CATALOG[category].forEach(function (family) {
		var key = family.toLowerCase();
		if (!GOOGLE_FONT_CATEGORY_BY_NAME[key]) GOOGLE_FONT_CATEGORY_BY_NAME[key] = category;
	});
});
var GOOGLE_FONT_SYSTEM_NAMES = {
	'auto': 1, 'condensed': 1, 'elegant': 1, 'display': 1,
	'serif': 1, 'sans-serif': 1, 'monospace': 1, 'cursive': 1, 'fantasy': 1, 'system-ui': 1,
	'ui-serif': 1, 'ui-sans-serif': 1, 'ui-monospace': 1, 'ui-rounded': 1, 'math': 1, 'emoji': 1, 'fangsong': 1,
	'-apple-system': 1, 'blinkmacsystemfont': 1, 'arial': 1, 'arial black': 1, 'arial narrow': 1,
	'helvetica': 1, 'helvetica neue': 1, 'times': 1, 'times new roman': 1, 'georgia': 1,
	'palatino': 1, 'palatino linotype': 1, 'book antiqua': 1, 'trebuchet ms': 1, 'verdana': 1, 'tahoma': 1,
	'geneva': 1, 'courier': 1, 'courier new': 1, 'consolas': 1, 'lucida console': 1, 'monaco': 1, 'menlo': 1,
	'impact': 1, 'candara': 1, 'calibri': 1, 'cambria': 1, 'century gothic': 1, 'gill sans': 1, 'baskerville': 1,
	'didot': 1, 'optima': 1, 'rockwell': 1, 'copperplate': 1, 'american typewriter': 1, 'futura': 1,
	'segoe ui': 1, 'segoe ui variable': 1, 'segoe ui black': 1, 'segoe ui light': 1, 'segoe ui semibold': 1, 'segoe ui semilight': 1,
	'segoe ui symbol': 1, 'segoe ui emoji': 1, 'segoe ui historic': 1, 'calibri light': 1, 'aptos': 1, 'aptos display': 1, 'aptos narrow': 1,
	'arial rounded mt bold': 1, 'microsoft yahei': 1, 'pingfang sc': 1, 'hiragino sans': 1, 'sf pro text': 1, 'sf pro display': 1
};
var GOOGLE_FONT_BASE_CHARACTERS = (function () {
	var characters = '';
	for (var code = 32; code <= 126; code++) characters += String.fromCharCode(code);
	characters += 'ÇĞİÖŞÜçğıöşüÉÈÊËÀÂÄÔÛÙÎÏéèêëàâäôûùîïÑñ';
	characters += '–—’‘“”…€£₺¥₽©®™•·';
	return characters;
})();
/* ══ Starter briefs (shown in the empty chat) ══ */
var STARTER_PROMPTS = [
	{ label: 'Weekend workshop', text: 'Workshop flyer: "Watercolour for Beginners", Saturday 17 January, 10am-4pm, Riverside Studio, 14 Mill Lane, $99 including materials, only 12 spots, register at example.com/watercolour or call 555-0142.' },
	{ label: 'Restaurant offer', text: 'Restaurant offer flyer: "2-for-1 pasta night", every Tuesday from 5pm at Casa Nova, 22 Harbour Road, dine-in only, mention the flyer, book on 555-0177.' },
	{ label: 'Hiring flyer', text: 'Hiring flyer for "Barista wanted": part-time weekends, $19 per hour plus tips, no experience needed, apply at jobs@beanhouse.example or in store at 8 King Street.' },
	{ label: 'Community notice', text: 'Community notice: free neighbourhood clean-up, Sunday 8 March, 9am, meet at Maple Park gates, gloves and bags provided, bring the family.' }
];

/* ══ Flyer design system (shared by the preview AND every export) ══
   All sizes use --u (1% of the flyer width), so the same free HTML/CSS
   design scales exactly from a 559 px A5 flyer to a 1600 px X banner. */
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
	'.fl-flyer.pal-terracotta { --bg: #FDF6F0; --ink: #2B1A14; --muted: #7C5A4B; --accent: #B45309; --on-accent: #FFFFFF; --accent2: #1E3A8A; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #FBE7DA; --line: #EBC9B5; --deep: #7C2D12; }',
	'.fl-flyer.pal-sage { --bg: #F4F7F2; --ink: #17231A; --muted: #56685A; --accent: #3F6212; --on-accent: #FFFFFF; --accent2: #C2410C; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #E3EDDF; --line: #C8D8C2; --deep: #365314; }',
	'.fl-flyer.pal-harbor { --bg: #FBF7F0; --ink: #10233E; --muted: #5B6675; --accent: #1E3A8A; --on-accent: #FFFFFF; --accent2: #F97316; --on-accent2: #1A1300; --panel: #FFFFFF; --soft: #E8EEF8; --line: #CBD8EA; --deep: #0F2A4A; }',
	'.fl-flyer.pal-plum { --bg: #FAF4F7; --ink: #2E1024; --muted: #75586B; --accent: #86198F; --on-accent: #FFFFFF; --accent2: #E11D48; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #F5DCEC; --line: #E7C3D9; --deep: #4A044E; }',
	'.fl-flyer.pal-clear-sky { --bg: #F2FBFF; --ink: #0B2B3C; --muted: #4A6C7D; --accent: #0E7490; --on-accent: #FFFFFF; --accent2: #F59E0B; --on-accent2: #1A1300; --panel: #FFFFFF; --soft: #DDF5FC; --line: #BCE5F1; --deep: #155E75; }',
	'.fl-flyer.pal-espresso { --bg: #1A120D; --ink: #FBF4E8; --muted: #CBB59D; --accent: #D97706; --on-accent: #1A120D; --accent2: #FBBF24; --on-accent2: #1A1404; --panel: #271B14; --soft: #32241A; --line: #4A3527; --deep: #0F0A07; }',
	'.fl-flyer.pal-emerald { --bg: #F3FBF7; --ink: #06281E; --muted: #426A5C; --accent: #047857; --on-accent: #FFFFFF; --accent2: #DB2777; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #D7F3E6; --line: #B7E4D2; --deep: #064E3B; }',
	'.fl-flyer.pal-tropical { --bg: #F0FDFA; --ink: #083344; --muted: #456A70; --accent: #0F766E; --on-accent: #FFFFFF; --accent2: #F97316; --on-accent2: #1A1300; --panel: #FFFFFF; --soft: #D7F7F1; --line: #B4EAE0; --deep: #115E59; }',
	'.fl-flyer.pal-burgundy { --bg: #1B0A10; --ink: #FDF2F5; --muted: #C9A4AE; --accent: #FB7185; --on-accent: #2A0812; --accent2: #FBBF24; --on-accent2: #1A1404; --panel: #2A111A; --soft: #3B1622; --line: #5A2435; --deep: #0D0407; }',
	'.fl-flyer.pal-cobalt { --bg: #F5F7FF; --ink: #101A3A; --muted: #4D5B85; --accent: #1D4ED8; --on-accent: #FFFFFF; --accent2: #DC2626; --on-accent2: #FFFFFF; --panel: #FFFFFF; --soft: #E1E9FF; --line: #C0D1FA; --deep: #172554; }',
	'',
	'/* Free HTML/CSS design root */',
	'.fl-flyer.fl-free-flyer .fl-free-root { position: absolute; inset: 0; overflow: hidden; }',
	'.fl-flyer.fl-free-flyer .fl-free-root.fl-free-fit-root { transform-origin: center center; }',
	'.fl-flyer.fl-free-flyer .fl-free-root *, .fl-flyer.fl-free-flyer .fl-free-root *::before, .fl-flyer.fl-free-flyer .fl-free-root *::after { box-sizing: border-box; }',
	'.fl-flyer.has-credit .fl-free-root { bottom: calc(var(--u) * 2); }',
	'',
	'/* Photo attribution - tiny and always at the very bottom, never over an image */',
	'.fl-flyer > .fl-free-credit { position: absolute; left: 0; right: 0; bottom: 0; height: calc(var(--u) * 2); z-index: 8; display: flex; align-items: flex-end; justify-content: center; box-sizing: border-box; padding: 0 calc(var(--u) * 1.2) calc(var(--u) * .18); margin: 0; border: 0; background: var(--bg); color: var(--muted); opacity: .55; font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif; font-size: calc(var(--u) * .88); font-weight: 500; line-height: 1.05; text-align: center; overflow-wrap: anywhere; pointer-events: none; }',
	'',
].join('\n');

var FLYER_EXTRA_CSS = `
/* Hidden elements: kept in the spec and Elements list, removed from preview and exports */
.fl-flyer .fl-hidden-element { display: none !important; }
/* Element links: transparent clickable overlay for any selected element */
.fl-has-element-link { position: relative; }
.fl-flyer .fl-el-link-overlay { position: absolute; display: block; z-index: 6; cursor: pointer; border-radius: inherit; background: transparent; text-decoration: none; color: transparent; font-size: 0; line-height: 0; }
.fl-flyer .fl-el-link-overlay.fl-el-link-cover { inset: 0; }
.fl-app #fl-stage .fl-el-link-overlay { pointer-events: none; }
.fl-flyer.fl-static-capturing, .fl-flyer.fl-static-capturing * { transform: none !important; translate: none !important; rotate: none !important; scale: none !important; transition: none !important; animation: none !important; }
/* Empty image areas: visible placeholder until a URL is set in the Elements inspector */
.fl-flyer .fl-free-root .fl-image-area { display: flex; align-items: center; justify-content: center; position: relative; overflow: hidden; background: linear-gradient(135deg, rgba(148, 163, 184, .18), rgba(148, 163, 184, .06)); border: calc(var(--u) * .35) dashed var(--muted); border-radius: calc(var(--u) * 1.6); color: var(--muted); }
.fl-flyer .fl-free-root .fl-image-area::before { content: "Image area"; font-family: "Inter", "Segoe UI", system-ui, sans-serif; font-size: calc(var(--u) * 2.4); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; opacity: .72; pointer-events: none; }
`;
FLYER_CSS = FLYER_CSS + '\n' + FLYER_EXTRA_CSS;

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
	for (var j = 0; j < FORMATS.length; j++) if (FORMATS[j].id === DEFAULT_FORMAT_ID) return FORMATS[j];
	return FORMATS[0];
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
function formatNeedsMobileReadability(format) {
	return !!(format && (format.kind === 'screen' || format.mobileReadable === true));
}
function formatMobileReadabilityRulesText(format) {
	if (!format) return '';
	if (format.kind === 'screen') return 'body copy, list items and table cells must be at least 3.6u (3.6% of width), labels/captions/footer at least 3.1u (photo credits are rendered separately by the tool), and the headline 6.5u to 13u. Use a clean readable Google Fonts body family (for example Inter, Source Sans 3 or Manrope) and reserve decorative display or script fonts for the headline or short labels. Never go below these sizes - cut words or rows instead.';
	if (format.mobileReadable) return 'body copy, list items and table cells must be at least 3.5u (3.5% of width), labels/captions/footer at least 3.1u (photo credits are rendered separately by the tool), and the headline 8u to 15u. Use a clean readable Google Fonts body family (for example Inter, Source Sans 3 or Manrope) and reserve decorative display or script fonts for the headline or short labels. Design a mobile-first single-column reading path: stacked short blocks, max 3 points and 3 facts, one CTA, no dense side-by-side columns, multi-column grids or cramped tables. The flyer must read comfortably on a 390 px phone without zoom and still print cleanly at A4. Never go below these sizes - cut words or rows instead.';
	return 'body copy must be at least 2.7u, labels/footer at least 1.9u and the headline 7u to 13u.';
}
function formatReadabilityMinimumsText(format) {
	if (!format) return '';
	if (format.kind === 'screen') return 'mobile screen - body, table cells and list items at least 3.5u; labels and footer at least 3.1u; headline 6.5u or larger; photo credits render separately in a tiny bottom strip';
	if (format.mobileReadable) return 'mobile-first print - body, table cells and list items at least 3.5u; labels and footer at least 3.1u; headline 8u or larger; single-column reading path readable on a 390 px phone without zoom; no dense multi-column grids or cramped tables; photo credits render separately in a tiny bottom strip';
	return 'print - body at least 2.7u; labels/footer at least 1.9u; headline 7u or larger';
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
function normalizeElementLinkUrl(value) {
	var raw = String(value === undefined || value === null ? '' : value).trim();
	if (!raw) return '';
	if (/^(mailto|tel):/i.test(raw)) return isSafeHref(raw) ? raw : '';
	if (/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(raw)) {
		var mail = 'mailto:' + raw;
		return isSafeHref(mail) ? mail : '';
	}
	var candidate = raw;
	if (/^www\./i.test(candidate)) candidate = 'https://' + candidate;
	else if (!/^[a-z][a-z0-9+.-]*:/i.test(candidate) && /^[^\s/]+\.[A-Za-z]{2,}(?:[/?#]\S*)?$/.test(candidate)) candidate = 'https://' + candidate;
	return safeUrl(candidate);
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
	DL: 1, DT: 1, DD: 1, PRE: 1, CODE: 1, KBD: 1, SAMP: 1, VAR: 1,
	TABLE: 1, CAPTION: 1, THEAD: 1, TBODY: 1, TFOOT: 1, TR: 1, TD: 1, TH: 1,
	SVG: 1, G: 1, PATH: 1, CIRCLE: 1, ELLIPSE: 1, RECT: 1, LINE: 1, POLYLINE: 1, POLYGON: 1,
	TEXT: 1, TSPAN: 1, TITLE: 1, DESC: 1, DEFS: 1, LINEARGRADIENT: 1, RADIALGRADIENT: 1, STOP: 1, CLIPPATH: 1, MASK: 1, PATTERN: 1, SYMBOL: 1, USE: 1,
	MARKER: 1, FILTER: 1, FEGAUSSIANBLUR: 1, FEDROPSHADOW: 1, FEOFFSET: 1, FEMERGE: 1, FEMERGENODE: 1, FECOLORMATRIX: 1, FEBLEND: 1, FECOMPOSITE: 1,
	FETURBULENCE: 1, FEDISPLACEMENTMAP: 1, FECOMPONENTTRANSFER: 1, FEFUNCR: 1, FEFUNCG: 1, FEFUNCB: 1, FEFUNCA: 1
};
var FREE_SVG_TAGS = { svg: 'svg', g: 'g', path: 'path', circle: 'circle', ellipse: 'ellipse', rect: 'rect', line: 'line', polyline: 'polyline', polygon: 'polygon', text: 'text', tspan: 'tspan', title: 'title', desc: 'desc', defs: 'defs', lineargradient: 'linearGradient', radialgradient: 'radialGradient', stop: 'stop', clippath: 'clipPath', mask: 'mask', pattern: 'pattern', symbol: 'symbol', use: 'use', marker: 'marker', filter: 'filter', fegaussianblur: 'feGaussianBlur', fedropshadow: 'feDropShadow', feoffset: 'feOffset', femerge: 'feMerge', femergenode: 'feMergeNode', fecolormatrix: 'feColorMatrix', feblend: 'feBlend', fecomposite: 'feComposite', feturbulence: 'feTurbulence', fedisplacementmap: 'feDisplacementMap', fecomponenttransfer: 'feComponentTransfer', fefuncr: 'feFuncR', fefuncg: 'feFuncG', fefuncb: 'feFuncB', fefunca: 'feFuncA' };
var FREE_HTML_ATTRS = {
	'class': 1, style: 1, title: 1, alt: 1, width: 1, height: 1, colspan: 1, rowspan: 1, 'data-fl-element-id': 1, 'data-fl-image-area': 1, 'aria-hidden': 1,
	viewbox: 1, fill: 1, 'fill-opacity': 1, 'fill-rule': 1, stroke: 1, 'stroke-width': 1,
	'stroke-linecap': 1, 'stroke-linejoin': 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, 'stroke-opacity': 1,
	opacity: 1, transform: 1, d: 1, cx: 1, cy: 1, r: 1, rx: 1, ry: 1, x: 1, y: 1, x1: 1, y1: 1, x2: 1, y2: 1, points: 1, preserveaspectratio: 1,
	id: 1, dx: 1, dy: 1, 'text-anchor': 1, 'dominant-baseline': 1, 'font-size': 1, 'font-family': 1, 'font-weight': 1, 'font-style': 1, 'letter-spacing': 1,
	gradientunits: 1, gradienttransform: 1, offset: 1, 'stop-color': 1, 'stop-opacity': 1, clippathunits: 1, maskunits: 1, patternunits: 1, 'vector-effect': 1, 'paint-order': 1,
	'clip-path': 1, mask: 1, filter: 1, 'clip-rule': 1, 'marker-start': 1, 'marker-mid': 1, 'marker-end': 1, markerwidth: 1, markerheight: 1, markerunits: 1, refx: 1, refy: 1, orient: 1,
	filterunits: 1, primitiveunits: 1, stddeviation: 1, 'flood-color': 1, 'flood-opacity': 1, 'in': 1, in2: 1, result: 1, mode: 1, operator: 1, k1: 1, k2: 1, k3: 1, k4: 1, 'color-interpolation-filters': 1,
	basefrequency: 1, numoctaves: 1, seed: 1, stitletiles: 1, type: 1, tablevalues: 1, slope: 1, intercept: 1, amplitude: 1, exponent: 1, scale: 1, xchannelselector: 1, ychannelselector: 1, values: 1,
	spreadmethod: 1, patterncontentunits: 1, patterntransform: 1, maskcontentunits: 1, pathlength: 1, startoffset: 1, textlength: 1, lengthadjust: 1, rotate: 1, 'text-decoration': 1, 'word-spacing': 1, 'baseline-shift': 1
};
function hasOnlySafeInternalUrlFunctions(value) {
	var matches = String(value || '').match(/url\s*\([^)]*\)/gi) || [];
	for (var i = 0; i < matches.length; i++) {
		if (!/^url\(\s*#[A-Za-z][A-Za-z0-9_-]{0,40}\s*\)$/i.test(matches[i])) return false;
	}
	return true;
}
function sanitizeFreeCssDeclarations(declText) {
	var parts = String(declText || '').split(';');
	var out = [];
	parts.forEach(function (part) {
		var decl = String(part || '').replace(/[\u0000-\u001F]/g, ' ').replace(/[{}]/g, ' ').trim();
		if (!decl || decl.length > 600) return;
		var colon = decl.indexOf(':');
		if (colon < 1) return;
		var rawProp = decl.slice(0, colon).trim();
		var prop = rawProp.toLowerCase();
		var val = decl.slice(colon + 1).trim();
		if (!/^(--[A-Za-z0-9_-]+|-?[a-z][a-z0-9-]*)$/.test(rawProp)) return;
		if (!val) return;
		if (/(@import|expression\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|-moz-binding)/i.test(decl)) return;
		if (/url\s*\(/i.test(decl) && !hasOnlySafeInternalUrlFunctions(decl)) return;
		if (prop === 'position' && /fixed/i.test(val)) return;
		if (prop === 'content' && /[<>]/.test(val)) return;
		out.push((rawProp.indexOf('--') === 0 ? rawProp : prop) + ':' + val);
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
function isFreeElementIdTarget(node) {
	if (!node || !node.tagName) return false;
	var tagName = String(node.tagName).toLowerCase();
	if (tagName === 'br' || tagName === 'hr') return false;
	if (node.namespaceURI === 'http://www.w3.org/2000/svg' && tagName !== 'svg') return false;
	return true;
}
function closestFreeElementWithId(node, root) {
	var current = node;
	while (current && current !== root) {
		if (current.getAttribute && /^fl-el-\d+$/.test(String(current.getAttribute('data-fl-element-id') || ''))) return current;
		current = current.parentElement;
	}
	return node;
}
function ensureFreeElementIds(root) {
	if (!root) return;
	var elements = Array.prototype.slice.call(root.querySelectorAll('*'));
	var usedIds = {};
	elements.forEach(function (node) {
		if (!isFreeElementIdTarget(node)) { node.removeAttribute('data-fl-element-id'); return; }
		var existingId = node.getAttribute('data-fl-element-id') || '';
		if (/^fl-el-\d+$/.test(existingId) && !usedIds[existingId]) { usedIds[existingId] = true; return; }
		node.removeAttribute('data-fl-element-id');
	});
	var nextNumber = 1;
	elements.forEach(function (node) {
		if (!isFreeElementIdTarget(node) || node.getAttribute('data-fl-element-id')) return;
		while (usedIds['fl-el-' + nextNumber]) nextNumber++;
		var newId = 'fl-el-' + nextNumber++;
		usedIds[newId] = true;
		node.setAttribute('data-fl-element-id', newId);
	});
}
function sanitizeFreeHtml(rawHtml, options) {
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
		var element = FREE_SVG_TAGS[lowerTag] ? document.createElementNS(svgNamespace, FREE_SVG_TAGS[lowerTag]) : document.createElement(lowerTag);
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
			var imageAreaFlag = String(node.getAttribute('data-fl-image-area') || '').toLowerCase();
			var isImageArea = !safeSrc && node.hasAttribute('data-fl-image-area') && (imageAreaFlag === '' || imageAreaFlag === 'true' || imageAreaFlag === '1');
			if (!safeSrc && !isImageArea) return;
			if (safeSrc) element.setAttribute('src', safeSrc);
			else element.setAttribute('data-fl-image-area', 'true');
		}
		var attributes = node.attributes || [];
		for (var i = 0; i < attributes.length; i++) {
			var attrName = String(attributes[i].name || '');
			var attrKey = attrName.toLowerCase();
			if (attrKey === 'href' || attrKey === 'src') {
				if (attrKey === 'href' && lowerTag === 'use') {
					var useHref = String(attributes[i].value || '').trim();
					if (/^#[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(useHref)) element.setAttribute('href', useHref);
				}
				continue;
			}
			if (attrKey === 'data-fl-image-area') {
				if (!element.getAttribute('src')) element.setAttribute('data-fl-image-area', 'true');
				continue;
			}
			if (!FREE_HTML_ATTRS[attrKey]) continue;
			var attrValue = String(attributes[i].value || '');
			if (attrKey === 'data-fl-element-id') {
				if (!/^fl-el-\d+$/.test(attrValue)) continue;
			} else if (attrKey === 'id') {
				if (!/^[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(attrValue)) continue;
			} else if (attrKey === 'class') {
				attrValue = attrValue.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 240);
				if (!attrValue) continue;
			} else if (attrKey === 'style') {
				attrValue = sanitizeFreeCssDeclarations(attrValue);
				if (!attrValue) continue;
			} else {
				if (attrValue.length > 500) attrValue = attrValue.slice(0, 500);
				if (/(javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|expression\s*\(|-moz-binding)/i.test(attrValue)) continue;
				if (/url\s*\(/i.test(attrValue) && !hasOnlySafeInternalUrlFunctions(attrValue)) continue;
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
	if (!options || options.assignElementIds !== false) ensureFreeElementIds(outputRoot);
	return outputRoot.innerHTML || '';
}
function normalizeCssScopeToken(rawToken) {
	var token = String(rawToken === undefined || rawToken === null ? '' : rawToken)
		.replace(/[^A-Za-z0-9_-]/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 64);
	return token || 'single';
}
function flyerCssScopeSelector(scopeToken) {
	return '.fl-flyer[data-fl-scope="' + normalizeCssScopeToken(scopeToken) + '"]';
}
function flyerScopedId(originalId, scopeToken) {
	return 'fl-' + normalizeCssScopeToken(scopeToken) + '-' + String(originalId || '').replace(/[^A-Za-z0-9_-]/g, '');
}
function rewriteFreeCssIdReferences(rawCss, scopeToken) {
	return String(rawCss || '').split('\n').map(function (line) {
		var braceIndex = line.indexOf('{');
		if (braceIndex < 1) return line;
		var selectorText = line.slice(0, braceIndex).replace(/#([A-Za-z][A-Za-z0-9_-]{0,40})/g, function (match, originalId) {
			return '#' + flyerScopedId(originalId, scopeToken);
		});
		var declarationText = line.slice(braceIndex).replace(/url\(\s*(['"]?)#([A-Za-z][A-Za-z0-9_-]{0,40})\1\s*\)/g, function (match, quote, originalId) {
			return 'url(#' + flyerScopedId(originalId, scopeToken) + ')';
		});
		return selectorText + declarationText;
	}).join('\n');
}
function rewriteFreeHtmlIds(cleanHtml, scopeToken) {
	if (!cleanHtml || !/ id\s*=/.test(cleanHtml) || typeof DOMParser === 'undefined') return cleanHtml;
	try {
		var doc = new DOMParser().parseFromString('<div id="fl-id-scope-root">' + cleanHtml + '</div>', 'text/html');
		var root = doc ? doc.getElementById('fl-id-scope-root') : null;
		if (!root) return cleanHtml;
		var idNodes = Array.prototype.slice.call(root.querySelectorAll('[id]'));
		if (!idNodes.length) return cleanHtml;
		var scopedIdByOriginalId = {};
		idNodes.forEach(function (node) {
			var originalId = String(node.getAttribute('id') || '').trim();
			if (!/^[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(originalId)) return;
			if (!scopedIdByOriginalId[originalId]) scopedIdByOriginalId[originalId] = flyerScopedId(originalId, scopeToken);
			node.setAttribute('id', scopedIdByOriginalId[originalId]);
		});
		var allNodes = [root].concat(Array.prototype.slice.call(root.querySelectorAll('*')));
		allNodes.forEach(function (node) {
			var attributes = node.attributes || [];
			for (var attributeIndex = 0; attributeIndex < attributes.length; attributeIndex++) {
				var attribute = attributes[attributeIndex];
				var attributeName = String(attribute.name || '');
				if (!attributeName || /^id$/i.test(attributeName) || attributeName.indexOf('data-fl-') === 0) continue;
				var attributeValue = String(attribute.value || '');
				var updatedValue = attributeValue.replace(/url\(\s*(['"]?)#([A-Za-z][A-Za-z0-9_-]{0,40})\1\s*\)/g, function (match, quote, originalId) {
					return scopedIdByOriginalId[originalId] ? 'url(#' + scopedIdByOriginalId[originalId] + ')' : match;
				});
				if (attributeName.toLowerCase() === 'href' && /^#[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(attributeValue)) {
					var linkedOriginalId = attributeValue.slice(1);
					if (scopedIdByOriginalId[linkedOriginalId]) updatedValue = '#' + scopedIdByOriginalId[linkedOriginalId];
				}
				if (updatedValue !== attributeValue) node.setAttribute(attributeName, updatedValue);
			}
		});
		return root.innerHTML || cleanHtml;
	} catch (e) { return cleanHtml; }
}
function scopeSelectorList(selectorText, scopeSelector) {
	var selectors = String(selectorText || '').split(',');
	var scopePrefix = scopeSelector ? scopeSelector + ' ' : '';
	var out = [];
	selectors.forEach(function (rawSelector) {
		var selector = String(rawSelector || '').trim().replace(/\s+/g, ' ');
		if (!selector) return;
		if (/^(html|body)(\b|$)/i.test(selector) || /^:root(\b|$)/i.test(selector)) return;
		var rootedSelector = selector.indexOf('.fl-free-root') === 0 ? selector : '.fl-free-root ' + selector;
		out.push(scopePrefix + rootedSelector);
	});
	return out.join(', ');
}
function scopeFreeCss(css, scopeSelector) {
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
		var scopedSelector = scopeSelectorList(selectorText, scopeSelector);
		if (!scopedSelector) return;
		out.push(scopedSelector + ' { ' + body + ' }');
	});
	return out.join('\n').slice(0, 40000);
}

/* ══ Google Fonts helper + free HTML/CSS design normalizer ══ */
function normalizeGoogleFontFamilyName(rawValue) {
	var value = String(rawValue === undefined || rawValue === null ? '' : rawValue)
		.replace(/^[\s'"]+|[\s'"]+$/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	if (!value || value.length > 60) return '';
	if (!/^[A-Za-z0-9][A-Za-z0-9 -]*$/.test(value)) return '';
	var key = value.toLowerCase();
	if (GOOGLE_FONT_SYSTEM_NAMES[key]) return '';
	return value;
}
function normalizeFreeDesign(raw, migrationOut) {
	if (!raw || typeof raw !== 'object') return null;
	var rawHtml = typeof raw.freeHtml === 'string' ? resolveCompanyLogoPlaceholders(raw.freeHtml) : '';
	var rawCss = typeof raw.freeCss === 'string' ? raw.freeCss : '';
	if (raw.freeDesign && typeof raw.freeDesign === 'object') {
		if (!rawHtml && typeof raw.freeDesign.html === 'string') rawHtml = resolveCompanyLogoPlaceholders(raw.freeDesign.html);
		if (!rawCss && typeof raw.freeDesign.css === 'string') rawCss = raw.freeDesign.css;
	}
	if (typeof rawHtml !== 'string' || !rawHtml.trim()) return null;
	var cleanHtml = sanitizeFreeHtml(rawHtml);
	if (!cleanHtml) return null;
	var legacyLogo = normalizeFlyerLogo(raw.logo);
	if (legacyLogo) {
		var existingLogoId = freeHtmlImageElementIdBySrc(cleanHtml, legacyLogo.url);
		if (existingLogoId) {
			if (migrationOut) migrationOut.logoElementId = existingLogoId;
		} else {
			var migratedLogoId = 'fl-el-' + aiPatchNextFreeElementNumber(cleanHtml);
			var migratedLogoMarkup = '<img data-fl-element-id="' + migratedLogoId + '" class="fl-company-logo" src="' + escAttr(legacyLogo.url) + '" alt="' + escAttr(legacyLogo.alt) + '" style="' + escAttr(legacyLogoImageStyle(legacyLogo)) + '">';
			var migratedHtml = sanitizeFreeHtml(cleanHtml + migratedLogoMarkup);
			if (migratedHtml) {
				cleanHtml = migratedHtml;
				if (migrationOut) migrationOut.logoElementId = freeHtmlImageElementIdBySrc(cleanHtml, legacyLogo.url) || migratedLogoId;
			}
		}
	}
	return { html: cleanHtml, css: sanitizeFreeCss(typeof rawCss === 'string' ? rawCss : '') };
}

/* ══ Free design selectable elements, hidden flags, static layout and spec normalization ══ */
function normalizeOverrideTextColor(raw) {
	var value = String(raw === undefined || raw === null ? '' : raw).trim();
	if (!value || value === 'auto') return '';
	if (value === 'ink' || value === 'muted' || value === 'accent') return value;
	return normalizeHex(value);
}
function overrideTextColorCss(value) {
	var normalized = normalizeOverrideTextColor(value);
	if (!normalized) return "";
	if (normalized === "ink") return "var(--ink)";
	if (normalized === "muted") return "var(--muted)";
	if (normalized === "accent") return "var(--accent)";
	return normalized;
}
function freePresetById(styleId) {
	for (var i = 0; i < FREE_QUICK_STYLES.length; i++) if (FREE_QUICK_STYLES[i].id === styleId) return FREE_QUICK_STYLES[i];
	return null;
}
function clampFreeFontSizeU(value) {
	var number = parseFloat(value);
	if (!isFinite(number)) return 0;
	number = Math.max(1.2, Math.min(35, Math.round(number * 100) / 100));
	return number;
}
function clampFreeOffsetU(value) {
	var number = parseFloat(value);
	if (!isFinite(number)) return 0;
	return Math.max(-80, Math.min(80, Math.round(number * 100) / 100));
}
function clampFreeSizeU(value) {
	var number = parseFloat(value);
	if (!isFinite(number)) return 0;
	return Math.max(0.5, Math.min(300, Math.round(number * 100) / 100));
}
function normalizeFreeElementOverride(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var out = {};
	var align = String(raw.align || '').trim();
	if (align === 'left' || align === 'center' || align === 'right') out.align = align;
	var textColor = normalizeOverrideTextColor(raw.textColor);
	if (textColor) out.textColor = textColor;
	var presetId = String(raw.preset || '').trim();
	if (presetId && freePresetById(presetId)) out.preset = presetId;
	var fontSizeU = clampFreeFontSizeU(raw.fontSizeU);
	if (fontSizeU > 0) out.fontSizeU = fontSizeU;
	var widthU = clampFreeSizeU(raw.widthU);
	if (widthU > 0) out.widthU = widthU;
	var heightU = clampFreeSizeU(raw.heightU);
	if (heightU > 0) out.heightU = heightU;
	var offsetXU = clampFreeOffsetU(raw.offsetXU);
	var offsetYU = clampFreeOffsetU(raw.offsetYU);
	if (offsetXU || offsetYU) {
		out.offsetXU = offsetXU;
		out.offsetYU = offsetYU;
		if (raw.inlineBlock) out.inlineBlock = true;
	}
	var url = normalizeElementLinkUrl(raw.url);
	if (url) out.url = url;
	if (raw.ignoreAspectRatio === true) out.ignoreAspectRatio = true;
	return Object.keys(out).length ? out : null;
}
function freeElementIdsFromHtml(html) {
	var ids = {};
	var pattern = /data-fl-element-id="(fl-el-\d+)"/g;
	var match;
	while ((match = pattern.exec(String(html || ''))) !== null) ids[match[1]] = true;
	return ids;
}
function normalizeHiddenTargetIds(raw, spec) {
	if (!spec || !Array.isArray(raw)) return [];
	var available = {};
	if (flyerLogoSettings(spec)) available['logo'] = true;
	var seen = {};
	var out = [];
	raw.forEach(function (rawId) {
		var targetId = cleanText(rawId, 80);
		if (!targetId || seen[targetId] || !available[targetId]) return;
		seen[targetId] = true;
		out.push(targetId);
	});
	return out;
}
function normalizeHiddenFreeElementIds(raw, spec) {
	if (!spec || !spec.freeDesign || !spec.freeDesign.html || !Array.isArray(raw)) return [];
	var presentIds = freeElementIdsFromHtml(spec.freeDesign.html);
	var seen = {};
	var out = [];
	raw.forEach(function (rawId) {
		var elementId = cleanText(rawId, 40);
		if (!/^fl-el-\d+$/.test(elementId) || seen[elementId] || !presentIds[elementId]) return;
		seen[elementId] = true;
		out.push(elementId);
	});
	return out;
}
function hiddenTargetIdList(spec) {
	return normalizeHiddenTargetIds(spec && spec.hiddenTargetIds, spec);
}
function hiddenFreeElementIdList(spec) {
	return normalizeHiddenFreeElementIds(spec && spec.hiddenFreeElementIds, spec);
}
function isTargetHidden(spec, targetId) {
	return hiddenTargetIdList(spec).indexOf(String(targetId || '')) > -1;
}
function isFreeElementHidden(spec, elementId) {
	return hiddenFreeElementIdList(spec).indexOf(String(elementId || '')) > -1;
}
function mergeHiddenTargetIdsForSpec(previousIds, incomingIds, spec) {
	return normalizeHiddenTargetIds((Array.isArray(previousIds) ? previousIds : []).concat(Array.isArray(incomingIds) ? incomingIds : []), spec);
}
function mergeHiddenFreeElementIdsForSpec(previousIds, incomingIds, spec) {
	return normalizeHiddenFreeElementIds((Array.isArray(previousIds) ? previousIds : []).concat(Array.isArray(incomingIds) ? incomingIds : []), spec);
}
function normalizeFreeOverrides(raw, spec) {
	if (!raw || typeof raw !== 'object' || !spec || !spec.freeDesign || !spec.freeDesign.html) return {};
	var presentIds = freeElementIdsFromHtml(spec.freeDesign.html);
	var out = {};
	Object.keys(raw).forEach(function (elementId) {
		if (!/^fl-el-\d+$/.test(elementId) || !presentIds[elementId]) return;
		var clean = normalizeFreeElementOverride(raw[elementId]);
		if (clean) out[elementId] = clean;
	});
	return out;
}
function mergeFreeOverridesForSpec(previousFreeOverrides, incomingFreeOverrides, spec) {
	if (!spec || !spec.freeDesign) return {};
	var merged = {};
	var previous = normalizeFreeOverrides(previousFreeOverrides, spec);
	var incoming = normalizeFreeOverrides(incomingFreeOverrides, spec);
	Object.keys(previous).forEach(function (elementId) { merged[elementId] = Object.assign({}, previous[elementId]); });
	Object.keys(incoming).forEach(function (elementId) {
		merged[elementId] = Object.assign({}, merged[elementId] || {}, incoming[elementId]);
	});
	return normalizeFreeOverrides(merged, spec);
}
function buildFreeOverrideCss(spec, scopeSelector) {
	var overrides = normalizeFreeOverrides(spec && spec.freeOverrides, spec);
	var rules = [];
	var scopePrefix = scopeSelector ? scopeSelector + ' ' : '';
	Object.keys(overrides).forEach(function (elementId) {
		var override = overrides[elementId];
		var selector = scopePrefix + '.fl-free-root [data-fl-element-id="' + elementId + '"]';
		if (override.preset) {
			var preset = freePresetById(override.preset);
			if (preset && preset.css) rules.push(selector + ' { ' + preset.css + ' }');
		}
		if (override.align) rules.push(selector + ' { text-align: ' + override.align + ' !important; }');
		if (override.fontSizeU) rules.push(selector + ' { font-size: calc(var(--u) * ' + override.fontSizeU + ') !important; }');
		if (override.widthU) rules.push(selector + ' { width: calc(var(--u) * ' + override.widthU + ') !important; max-width: none !important; min-width: 0 !important; }');
		if (override.heightU) rules.push(selector + ' { height: calc(var(--u) * ' + override.heightU + ') !important; max-height: none !important; min-height: 0 !important; }');
		if (override.textColor) {
			var textColorCss = overrideTextColorCss(override.textColor);
			if (textColorCss) rules.push(selector + ', ' + selector + ' * { color: ' + textColorCss + ' !important; }');
		}
		if (override.offsetXU || override.offsetYU) {
			var moveCss = selector + ' { translate: calc(var(--u) * ' + (override.offsetXU || 0) + ') calc(var(--u) * ' + (override.offsetYU || 0) + ') !important;';
			if (override.inlineBlock) moveCss += ' display: inline-block !important;';
			moveCss += ' }';
			rules.push(moveCss);
		}
	});
	hiddenFreeElementIdList(spec).forEach(function (elementId) {
		rules.push(scopePrefix + '.fl-free-root [data-fl-element-id="' + elementId + '"] { display: none !important; }');
		rules.push(scopePrefix + '.fl-free-root [data-fl-link-source="' + elementId + '"] { display: none !important; }');
	});
	return rules.join('\n');
}
function roundStaticLayoutUnit(value) {
	var number = parseFloat(value);
	if (!isFinite(number)) return null;
	return Math.round(Math.max(-4000, Math.min(4000, number)) * 1000) / 1000;
}
function normalizeStaticLayout(raw, spec, formatId) {
	if (!raw || typeof raw !== 'object' || !raw.elements || typeof raw.elements !== 'object' || !spec) return null;
	if (raw.kind !== 'free' || !spec.freeDesign || !spec.freeDesign.html) return null;
	var presentFreeIds = freeElementIdsFromHtml(spec.freeDesign.html);
	var allowed = {};
	Object.keys(presentFreeIds).forEach(function (elementId) { allowed[elementId] = true; });
	var elements = {};
	Object.keys(raw.elements).forEach(function (key) {
		if (!allowed[key]) return;
		var entry = raw.elements[key];
		if (!entry || typeof entry !== 'object') return;
		var xU = roundStaticLayoutUnit(entry.xU);
		var yU = roundStaticLayoutUnit(entry.yU);
		var widthU = roundStaticLayoutUnit(entry.widthU);
		var heightU = roundStaticLayoutUnit(entry.heightU);
		if (xU === null || yU === null || widthU === null || heightU === null) return;
		if (widthU <= 0 || heightU <= 0) return;
		elements[key] = { xU: xU, yU: yU, widthU: widthU, heightU: heightU };
	});
	if (!Object.keys(elements).length) return null;
	return { kind: 'free', formatId: cleanText(raw.formatId, 40) || cleanText(formatId, 40), elements: elements };
}
function staticLayoutForSpec(spec, kind, format) {
	if (kind && kind !== 'free') return null;
	var layout = spec && spec.staticLayout;
	if (!layout || layout.kind !== 'free' || !layout.elements) return null;
	if (format && layout.formatId && layout.formatId !== format.id) return null;
	return layout;
}
function buildStaticLayoutCss(spec, kind, format, scopeSelector) {
	if (kind && kind !== 'free') return '';
	var layout = staticLayoutForSpec(spec, 'free', format);
	if (!layout) return '';
	var rules = [];
	var scopePrefix = scopeSelector ? scopeSelector + ' ' : '';
	Object.keys(layout.elements).forEach(function (key) {
		var entry = layout.elements[key];
		var selector = scopePrefix + '.fl-free-root [data-fl-element-id="' + key + '"]';
		rules.push(selector + ' { position: absolute !important; left: calc(var(--u) * ' + entry.xU + '); top: calc(var(--u) * ' + entry.yU + '); width: calc(var(--u) * ' + entry.widthU + '); height: calc(var(--u) * ' + entry.heightU + '); margin: 0 !important; }');
	});
	return rules.join('\n');
}
function captureStaticLayoutFromStage(spec, format) {
	if (!spec || !format || typeof document === 'undefined' || !spec.freeDesign || !spec.freeDesign.html) return null;
	var scaled = el('fl-scaled');
	var flyer = scaled ? scaled.querySelector('.fl-flyer') : null;
	if (!flyer) return null;
	var flyerRect = flyer.getBoundingClientRect();
	if (!flyerRect || !isFinite(flyerRect.width) || flyerRect.width <= 0 || !format.w) return null;
	var scale = flyerRect.width / format.w;
	var uPx = format.w / 100;
	if (!scale || !isFinite(scale) || !uPx) return null;
	var elements = {};
	function round3(value) { var rounded = Math.round(value * 1000) / 1000; return isFinite(rounded) ? rounded : null; }
	function captureNode(node, containerRect, borderLeftPx, borderTopPx, key) {
		if (!key) return;
		var rect = node.getBoundingClientRect();
		if (!rect || !isFinite(rect.width) || !isFinite(rect.height) || (rect.width <= 0 && rect.height <= 0)) return;
		var xU = round3((rect.left - containerRect.left) / scale / uPx - borderLeftPx / uPx);
		var yU = round3((rect.top - containerRect.top) / scale / uPx - borderTopPx / uPx);
		var widthU = round3(rect.width / scale / uPx);
		var heightU = round3(rect.height / scale / uPx);
		if (xU === null || yU === null || widthU === null || heightU === null || widthU <= 0 || heightU <= 0) return;
		elements[key] = { xU: xU, yU: yU, widthU: widthU, heightU: heightU };
	}
	flyer.classList.add('fl-static-capturing');
	try {
		var freeRoot = flyer.querySelector('.fl-free-root');
		if (!freeRoot) return null;
		var rootRect = freeRoot.getBoundingClientRect();
		var rootStyle = getComputedStyle(freeRoot);
		var rootBorderLeft = parseFloat(rootStyle.borderLeftWidth) || 0;
		var rootBorderTop = parseFloat(rootStyle.borderTopWidth) || 0;
		Array.prototype.forEach.call(freeRoot.querySelectorAll('[data-fl-element-id]'), function (node) {
			var elementId = freeElementIdOf(node);
			if (!elementId) return;
			var ancestor = node.parentElement;
			while (ancestor && ancestor !== freeRoot && !freeElementIdOf(ancestor)) ancestor = ancestor.parentElement;
			if (ancestor && ancestor !== freeRoot) {
				var ancestorStyle = getComputedStyle(ancestor);
				captureNode(node, ancestor.getBoundingClientRect(), parseFloat(ancestorStyle.borderLeftWidth) || 0, parseFloat(ancestorStyle.borderTopWidth) || 0, elementId);
			} else {
				captureNode(node, rootRect, rootBorderLeft, rootBorderTop, elementId);
			}
		});
		if (!Object.keys(elements).length) return null;
		return { kind: 'free', formatId: format.id, elements: elements };
	} finally {
		flyer.classList.remove('fl-static-capturing');
	}
}
function pruneFreeStaticLayoutEntries(spec) {
	if (!spec || !spec.staticLayout || spec.staticLayout.kind !== 'free') return;
	var presentIds = freeElementIdsFromHtml(spec.freeDesign && spec.freeDesign.html ? spec.freeDesign.html : '');
	var kept = {};
	Object.keys(spec.staticLayout.elements || {}).forEach(function (elementId) {
		if (presentIds[elementId]) kept[elementId] = spec.staticLayout.elements[elementId];
	});
	if (Object.keys(kept).length) spec.staticLayout = { kind: 'free', formatId: spec.staticLayout.formatId, elements: kept };
	else delete spec.staticLayout;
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
function resolveCompanyLogoPlaceholders(rawValue) {
	var textValue = typeof rawValue === 'string' ? rawValue : '';
	if (textValue.indexOf('{{') === -1) return rawValue;
	return textValue.replace(/\{\{\s*LOGO\s*[:|-]\s*([A-Za-z0-9_-]+)\s*\}\}/gi, function (fullToken, logoKey) {
		var logoUrl = companyLogoUrlByKey(logoKey) || companyLogoUrlByKey(String(logoKey || '').toLowerCase());
		return logoUrl || fullToken;
	});
}
function resolveCompanyLogoPlaceholdersDeep(rawValue) {
	if (typeof rawValue === 'string') return resolveCompanyLogoPlaceholders(rawValue);
	if (Array.isArray(rawValue)) {
		for (var i = 0; i < rawValue.length; i++) rawValue[i] = resolveCompanyLogoPlaceholdersDeep(rawValue[i]);
		return rawValue;
	}
	if (rawValue && typeof rawValue === 'object') {
		Object.keys(rawValue).forEach(function (objectKey) {
			rawValue[objectKey] = resolveCompanyLogoPlaceholdersDeep(rawValue[objectKey]);
		});
	}
	return rawValue;
}
function legacyLogoImageStyle(logo) {
	var heightBySize = { small: '4.6', medium: '6.4', large: '8.2' };
	var heightU = heightBySize[logo && logo.size] || heightBySize.small;
	var styleParts = [
		'position:absolute', 'z-index:6',
		'height:calc(var(--u) * ' + heightU + ')', 'width:auto',
		'max-width:calc(var(--u) * 34)', 'object-fit:contain'
	];
	if (logo && logo.placement === 'footer') {
		styleParts.push('top:auto');
		styleParts.push('bottom:calc(var(--u) * 3.4)');
	} else {
		styleParts.push('top:calc(var(--u) * 3.4)');
	}
	if (logo && logo.align === 'center') {
		styleParts.push('left:50%');
		styleParts.push('transform:translateX(-50%)');
	} else if (logo && logo.align === 'right') {
		styleParts.push('left:auto');
		styleParts.push('right:calc(var(--u) * 3.4)');
	} else {
		styleParts.push('left:calc(var(--u) * 3.4)');
	}
	return styleParts.join(';') + ';';
}
function freeHtmlImageElementIdBySrc(html, logoUrl) {
	if (!html || !logoUrl) return '';
	var host = document.createElement('div');
	host.innerHTML = html;
	var images = host.querySelectorAll('img');
	for (var i = 0; i < images.length; i++) {
		var imageSrc = String(images[i].getAttribute('src') || '').trim();
		if (!imageSrc || (imageSrc !== logoUrl && safeImageUrl(imageSrc) !== logoUrl)) continue;
		var elementId = String(images[i].getAttribute('data-fl-element-id') || '');
		if (/^fl-el-\d+$/.test(elementId)) return elementId;
	}
	return '';
}
function freeDesignLogoImages(spec) {
	var html = spec && spec.freeDesign && typeof spec.freeDesign.html === 'string' ? spec.freeDesign.html : '';
	if (!html) return [];
	var host = document.createElement('div');
	host.innerHTML = html;
	var profileLogoUrls = {};
	((_companyProfile && _companyProfile.logos) || []).forEach(function (profileLogo) {
		var profileUrl = profileLogo && profileLogo.url ? String(profileLogo.url) : '';
		if (profileUrl) profileLogoUrls[profileUrl] = true;
	});
	var found = [];
	var images = host.querySelectorAll('img');
	for (var i = 0; i < images.length; i++) {
		var imageNode = images[i];
		var imageSrc = String(imageNode.getAttribute('src') || '').trim();
		var imageAlt = String(imageNode.getAttribute('alt') || '').trim();
		var imageClass = String(imageNode.getAttribute('class') || '');
		var isLogoImage = imageClass.indexOf('fl-company-logo') > -1 || /logo/i.test(imageAlt) || !!profileLogoUrls[imageSrc];
		if (!isLogoImage) continue;
		var imageElementId = String(imageNode.getAttribute('data-fl-element-id') || '');
		found.push({
			elementId: imageElementId,
			url: imageSrc,
			alt: imageAlt,
			hidden: imageClass.split(/\s+/).indexOf('fl-hidden-element') > -1 || isFreeElementHidden(spec, imageElementId)
		});
	}
	return found;
}


function normalizeFlyerSpec(raw, formatId) {
	if (!raw || typeof raw !== 'object') return null;
	var headline = cleanText(raw.headline, 90);
	if (!headline) return null;
	var freeDesignMigration = {};
	var freeDesign = normalizeFreeDesign(raw, freeDesignMigration);
	if (!freeDesign) return null;
	var spec = {};
	spec.headline = headline;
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
	var normalizedImageCredits = normalizeImageCredits(raw.imageCredits);
	if (normalizedImageCredits.length) spec.imageCredits = normalizedImageCredits;
	spec.footer = cleanText(raw.footer, 140);
	spec.caption = cleanMultilineText(raw.caption, 600);
	spec.hashtags = normalizeHashtags(raw.hashtags);
	spec.summary = cleanText(raw.summary, 240);
	spec.suggestions = normalizeSuggestions(raw.suggestions);
	spec.freeDesign = freeDesign;
	var normalizedFreeOverrides = normalizeFreeOverrides(raw.freeOverrides, spec);
	if (Object.keys(normalizedFreeOverrides).length) spec.freeOverrides = normalizedFreeOverrides;
	var legacyHiddenTargetIds = Array.isArray(raw.hiddenTargetIds) ? raw.hiddenTargetIds.map(function (hiddenTargetId) { return String(hiddenTargetId || '').trim().toLowerCase(); }) : [];
	var hiddenFreeElementInput = Array.isArray(raw.hiddenFreeElementIds) ? raw.hiddenFreeElementIds.slice() : [];
	if (freeDesignMigration.logoElementId && legacyHiddenTargetIds.indexOf('logo') > -1 && hiddenFreeElementInput.indexOf(freeDesignMigration.logoElementId) === -1) hiddenFreeElementInput.push(freeDesignMigration.logoElementId);
	var normalizedHiddenFreeElements = normalizeHiddenFreeElementIds(hiddenFreeElementInput, spec);
	if (normalizedHiddenFreeElements.length) spec.hiddenFreeElementIds = normalizedHiddenFreeElements;
	var normalizedStaticLayout = normalizeStaticLayout(raw.staticLayout, spec, formatId);
	if (normalizedStaticLayout) spec.staticLayout = normalizedStaticLayout;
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
function displayWordCount(spec) {
	if (!spec) return 0;
	var parts = [spec.kicker, spec.badge, spec.headline, spec.subheadline];
	(spec.points || []).forEach(function (point) { parts.push(point); });
	(spec.facts || []).forEach(function (fact) { parts.push(fact.label); parts.push(fact.value); });
	if (spec.offer) { parts.push(spec.offer.label); parts.push(spec.offer.value); parts.push(spec.offer.note); }
	if (spec.cta) { parts.push(spec.cta.label); parts.push(spec.cta.detail); }
	(spec.links || []).forEach(function (link) { parts.push(link.label); });
	(spec.contact || []).forEach(function (row) { parts.push(row.label); parts.push(row.value); });
	parts.push(spec.footer);
	var text = parts.filter(Boolean).join(' ');
	var words = text.split(/\s+/).filter(function (word) { return /[A-Za-z0-9\u00C0-\u024F]/.test(word); });
	return words.length;
}
function specHasLinkOrContact(spec) {
	if (!spec) return false;
	if (spec.cta && spec.cta.url) return true;
	if (spec.links && spec.links.length) return true;
	if (spec.contact && spec.contact.length) return true;
	return false;
}

/* ══ Persisted model ══ */
function defaultFormatId() {
	var wanted = String(readParamSafe('defaultFormat', '') || '');
	for (var i = 0; i < FORMATS.length; i++) if (FORMATS[i].id === wanted) return wanted;
	return DEFAULT_FORMAT_ID;
}
function defaultPageRecord(formatId, name, paletteChoice) {
	var safeFormat = FORMATS.some(function (format) { return format.id === formatId; }) ? String(formatId) : defaultFormatId();
	return {
		id: uid('pg'),
		name: cleanText(name, 60) || 'Page 1',
		format: safeFormat,
		flyerFormat: '',
		paletteChoice: PALETTE_IDS.indexOf(String(paletteChoice || '')) > -1 ? String(paletteChoice) : '',
		designDirection: '',
		flyer: null
	};
}
function activePageRecord(database) {
	var target = database || DB;
	if (!target || !Array.isArray(target.pages) || !target.pages.length) {
		target.pages = [defaultPageRecord(defaultFormatId(), 'Page 1')];
		target.activePageId = target.pages[0].id;
	}
	for (var i = 0; i < target.pages.length; i++) {
		if (target.pages[i] && target.pages[i].id === target.activePageId) return target.pages[i];
	}
	target.activePageId = target.pages[0].id;
	return target.pages[0];
}
function activePage() { return activePageRecord(DB); }
function activePageIndex(database) {
	var target = database || DB;
	if (!target || !Array.isArray(target.pages)) return 0;
	for (var i = 0; i < target.pages.length; i++) if (target.pages[i].id === target.activePageId) return i;
	return 0;
}
function attachPageAccessors(database) {
	if (!database) return database;
	function page() { return activePageRecord(database); }
	var definitions = {
		format: {
			get: function () { return page().format; },
			set: function (value) { var id = String(value || ''); if (FORMATS.some(function (format) { return format.id === id; })) page().format = id; }
		},
		flyerFormat: {
			get: function () { return page().flyerFormat || ''; },
			set: function (value) { var id = String(value || ''); page().flyerFormat = FORMATS.some(function (format) { return format.id === id; }) ? id : ''; }
		},
		paletteChoice: {
			get: function () { return page().paletteChoice || ''; },
			set: function (value) { var id = String(value || ''); page().paletteChoice = PALETTE_IDS.indexOf(id) > -1 ? id : ''; }
		},
		flyer: {
			get: function () { return page().flyer || null; },
			set: function (value) { page().flyer = value || null; }
		}
	};
	Object.keys(definitions).forEach(function (key) {
		try { Object.defineProperty(database, key, { enumerable: false, configurable: true, get: definitions[key].get, set: definitions[key].set }); } catch (e) {}
	});
	return database;
}
function defaultDB() {
	var firstPage = defaultPageRecord(defaultFormatId(), 'Page 1');
	var database = {
		version: DB_VERSION,
		pages: [firstPage],
		activePageId: firstPage.id,
		savedVersions: [],
		alternatives: [],
		activeAlternativeId: '',
		localMemory: defaultSharedMemory(),
		savedImages: [],
		activeSessionId: '',
		pageChatSessionIds: {},
		chatCache: { sessionId: '', messages: [] },
		referenceTemplate: null,
		_instanceId: '',
		_parentRecordId: ''
	};
	return attachPageAccessors(database);
}
function normalizePageRecord(raw, index, fallbackFormat) {
	var entry = raw && typeof raw === 'object' ? raw : {};
	var entryFormat = FORMATS.some(function (format) { return format.id === entry.format; }) ? String(entry.format) : (FORMATS.some(function (format) { return format.id === fallbackFormat; }) ? fallbackFormat : defaultFormatId());
	var flyer = normalizeFlyerSpec(entry.flyer, entryFormat);
	var flyerFormat = FORMATS.some(function (format) { return format.id === entry.flyerFormat; }) ? String(entry.flyerFormat) : (flyer ? entryFormat : '');
	var rawId = String(entry.id || '');
	return {
		id: /^[A-Za-z0-9_-]{1,80}$/.test(rawId) ? rawId : uid('pg'),
		name: cleanText(entry.name, 60) || ('Page ' + (index + 1)),
		format: entryFormat,
		flyerFormat: flyerFormat,
		paletteChoice: PALETTE_IDS.indexOf(String(entry.paletteChoice || '')) > -1 ? String(entry.paletteChoice) : '',
		designDirection: DESIGN_DIRECTIONS.some(function (direction) { return direction.id === entry.designDirection; }) ? String(entry.designDirection) : '',
		flyer: flyer
	};
}
function normalizePages(rawPages, fallbackFormat, allowDefault) {
	var out = [];
	var seenIds = {};
	(Array.isArray(rawPages) ? rawPages : []).forEach(function (item, index) {
		var page = normalizePageRecord(item, index, fallbackFormat);
		if (!page) return;
		if (seenIds[page.id]) page.id = uid('pg');
		seenIds[page.id] = true;
		out.push(page);
	});
	out = out.slice(0, PAGE_MAX);
	if (!out.length && allowDefault !== false) out = [defaultPageRecord(fallbackFormat, 'Page 1')];
	return out;
}
function normalizePageChatSessionIds(raw, pages) {
	var out = {};
	var validPageIds = {};
	(Array.isArray(pages) ? pages : []).forEach(function (page) { if (page && page.id) validPageIds[page.id] = true; });
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
	Object.keys(raw).forEach(function (pageId) {
		if (!validPageIds[pageId]) return;
		var sessionId = cleanText(raw[pageId], 120);
		if (sessionId) out[pageId] = sessionId;
	});
	return out;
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
	var fallbackFormat = defaultFormatId();
	if (Array.isArray(val.pages) && val.pages.length && val.pages[0] && FORMATS.some(function (format) { return format.id === val.pages[0].format; })) fallbackFormat = String(val.pages[0].format);
	base.pages = normalizePages(val.pages, fallbackFormat, true);
	base.activePageId = String(val.activePageId || '');
	if (!base.pages.some(function (page) { return page.id === base.activePageId; })) base.activePageId = base.pages[0].id;
	base.savedVersions = normalizeSavedVersions(val.savedVersions, fallbackFormat);
	base.alternatives = normalizeAlternatives(val.alternatives, base.pages[0].format);
	base.activeAlternativeId = String(val.activeAlternativeId || '');
	if (!base.alternatives.some(function (item) { return item.id === base.activeAlternativeId; })) base.activeAlternativeId = '';
	base.localMemory = normalizeSharedMemory(val.localMemory);
	base.activeSessionId = String(val.activeSessionId || '');
	base.pageChatSessionIds = normalizePageChatSessionIds(val.pageChatSessionIds, base.pages);
	base.chatCache = normalizeChatCache(val.chatCache, base.activeSessionId);
	base.savedImages = normalizeSavedImages(val.savedImages);
	base.referenceTemplate = normalizeReferenceTemplate(val.referenceTemplate);
	base._instanceId = String(val._instanceId || '');
	base._parentRecordId = String(val._parentRecordId || '');
	return attachPageAccessors(base);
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
		houseStyle: { palette: '', accent: '' },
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
	var style = { palette: '', accent: '' };
	if (!raw || typeof raw !== 'object') return style;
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
	var palette = String(raw.palette || '');
	if (PALETTE_IDS.indexOf(palette) === -1) palette = '';
	return {
		headline: headline,
		format: formatId,
		palette: palette,
		accent: normalizeHex(raw.accent || ''),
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
	return normalizeFlyerSummary({
		headline: spec.headline,
		palette: spec.palette,
		accent: spec.accent || '',
		format: formatId || '',
		at: (meta && meta.at) || '',
		source: (meta && meta.source) || ''
	});
}
function flyerSummaryKey(summary) {
	if (!summary) return '';
	return [String(summary.headline || '').toLowerCase(), summary.palette || '', summary.accent || '', summary.format || ''].join('|');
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
	var paletteCounts = {}, accentCounts = {};
	(flyers || []).forEach(function (flyer) {
		if (flyer.palette) paletteCounts[flyer.palette] = (paletteCounts[flyer.palette] || 0) + 1;
		if (flyer.accent) accentCounts[flyer.accent] = (accentCounts[flyer.accent] || 0) + 1;
	});
	return { palette: tallyTopEntry(paletteCounts, 1), accent: tallyTopEntry(accentCounts, 2) };
}
function effectiveHouseStyle() {
	var stored = (_sharedScope.memory && _sharedScope.memory.houseStyle) || { palette: '', accent: '' };
	var derived = deriveHouseStyle(_sharedScope.flyers || []);
	return { palette: stored.palette || derived.palette, accent: stored.accent || derived.accent };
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
	var remoteHasStyle = !!(remote.houseStyle.palette || remote.houseStyle.accent);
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
		if (!hadPreviousFlyers && !memory.houseStyle.palette) {
			memory.houseStyle = normalizeHouseStyle({ palette: summary.palette, accent: summary.accent });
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
	var hasStyle = !!(style.palette || style.accent);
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
		lines.push('House style (default look for consistency when it fits the new brief; switch to a subject-appropriate palette when the new subject clearly needs a different mood - for daytime seminars, workshops, classes, conferences, health, food or community flyers prefer a light palette even if the house style palette is dark):');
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
			if (flyer.palette) bits.push('palette ' + flyer.palette);
			if (flyer.accent) bits.push('accent ' + flyer.accent);
			bits.push('HTML/CSS design');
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
		lines.push('- Brand logos (place one as a normal <img class="fl-company-logo" src="..." alt="..."> inside freeHtml; use the exact placeholder src {{LOGO:key}} for embedded logos; never invent a logo):');
		_companyProfile.logos.forEach(function (logo) {
			lines.push('  - ' + logo.key + ' - ' + logo.name + ' (' + logo.kind + ')' + (logo.url.length <= 260 ? ' - ' + logo.url : ' - embedded image; use src {{LOGO:' + logo.key + '}}'));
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
	lines.push('Priority: follow the user request first, then this reference template as the primary style direction (it overrides folder house style unless the user asks for a different look).');
	if (reference.palette && reference.palette.length) {
		lines.push('Reference colours (dominant actual pixels, first is usually the background): ' + reference.palette.join(', '));
		lines.push('Pick the named palette closest to the reference background and ink, and set "accent" to the reference main accent colour from the analysis (for example #RRGGBB) unless the user asks for another colour.');
	}
	if (reference.analysisText) {
		lines.push('Design analysis:');
		lines.push(truncate(reference.analysisText, 5200));
	}
	lines.push('How to apply it: recreate the reference composition and colour blocking as custom HTML/CSS inside freeHtml and freeCss - mirror its column structure, cards, bands, region order, hierarchy and spacing, and match the colours with the palette variables plus the accent colour. Only use real image URLs from the prompt.');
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
	if (_referenceBusy || aiWorkInProgress() || !canEditNow()) return;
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
	if (leftPanelWorkInProgress() || !canEditNow()) return;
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
	'You return ONE JSON wrapper object. The flyer design itself is a complete, bespoke HTML + CSS composition inside the "freeHtml" and "freeCss" strings. The tool sanitises and scopes your HTML/CSS, renders it inside a fixed target-format frame and exports it as PDF, PNG or HTML. Always put the complete visual design inside freeHtml and freeCss. Never return markdown or scripts; only freeHtml/freeCss may contain HTML/CSS. If the user writes in another language, write the flyer copy in that language.',
	'',
	'REQUEST INTENT - DECIDE BEFORE YOU EDIT',
	'- First decide what the user is asking for. A DESIGN CHANGE asks you to modify the flyer (copy, content, style, colours, layout, photo/logo, format or an element). Only a design change returns action "build".',
	'- A TEXT-ONLY REQUEST asks for words ABOUT the current flyer: an explanation, description, summary, list of contents, review, advice, or a prompt/instructions for another AI. It is NOT a design change.',
	'- For ANY text-only request return {"action":"chat","reply":"<the complete requested text>"} and no flyer fields. Do NOT include headline, palette, freeHtml, freeCss, freeOverrides or any flyer spec fields, and never redesign, rewrite or re-apply the flyer.',
	'- When the user asks for a prompt to use with another AI, write a complete self-contained prompt in "reply" that includes the flyer format, visual direction and every content detail from CURRENT FLYER (headline, subheadline, kicker, badge, points, facts, offer, CTA, links, contact, footer, image/logo, caption, hashtags). Do not change the flyer.',
	'- If a request is ambiguous, use action "clarify" with one short question instead of guessing and rewriting the design.',
	'',
	'WHAT MAKES A FLYER WORK - NON-NEGOTIABLE DESIGN LAWS',
	'1. ONE message per flyer. Decide the single most important thing (offer, event, announcement) and lead with it.',
	'2. Strong hierarchy: one headline (3 to 8 words - the thing the eye reads first), one supporting subheadline (max 15 words), at most 4 short points, then the facts (when / where / price), then ONE call to action.',
	'3. Write for a glance: no paragraphs, no sentences over 12 words, no repeated information. If the date is already in facts, do not repeat it in the subheadline unless it is the hook.',
	'4. Stay within the word budget in the TARGET FORMAT section.',
	'5. Contrast first: never put light text on a light background. Pick one of the palettes and use its CSS variables.',
	'6. Highlight ONE key phrase naturally in the HTML (for example with a span, underline, colour block or underline stroke) - do not overdo effects.',
	'7. Omit empty fields. Do not invent filler. No ALL CAPS sentences (uppercase only short labels if the design needs it). No emojis in copy unless the user used emojis.',
	'8. Never repeat the same information twice (for example the same phone in cta.detail and contact).',
	'9. MOBILE READABILITY - NON-NEGOTIABLE: most flyers are read on a phone, including the default A4 poster. On screen formats and A4 poster every text must stay readable when the flyer is shown 390 px wide without zoom: body copy, points, facts values, table cells, list items and CTA labels at least 3.5u (about 38 px on a 1080 px canvas); kicker, badges, labels, captions, notes and footer at least 3.1u; photo credits are drawn separately by the tool in a tiny bottom strip and are never part of your text; headline 6.5u or larger (A4 poster 8u or larger). On A4 poster use a mobile-first single-column vertical reading path, stacked short blocks, max 3 points and 3 facts, short lines and one CTA so nothing needs zoom. Use a clean readable body font (Inter, Source Sans 3, Lato or a similar Google Fonts family) and reserve condensed, serif, display, script or mono fonts for headlines, prices and short labels. Never shrink text to fit - cut words, shorten cells, merge facts or drop a section instead. On other print formats (A5, A4 landscape) keep body at least 2.7u and labels/footer at least 1.9u.',
	'',
	'10. TEXT LAYOUT SAFETY - NON-NEGOTIABLE: every text element must occupy its own non-overlapping area. Never place one heading, subtitle, badge or paragraph over another text element. Do not use negative margins, absolute top/left values or line-height below 1.05 to stack multi-line text; leave at least 1.5u vertical space between adjacent text blocks. Decorative oversized words or numerals must be SVG shapes, CSS shadows or non-overlapping background layers; a visible second copy of a heading, even with aria-hidden, is still text and will be flagged. Never duplicate a heading as a separate shadow, outline or 3D text layer; use CSS text-shadow, -webkit-text-stroke with paint-order, background-clip:text or SVG text instead. The tool measures every visible text line, including visible aria-hidden layers, and blocks any text-on-text overlap.',
	'',
	'11. VISIBLE AREA SAFETY - NON-NEGOTIABLE: every content element (text block, heading, image, photo, image area, table, list item, badge, CTA, logo or meaningful icon) must sit completely inside the target frame with at least 2u safe margin from every edge, and leave the bottom 2.5u clear when a credit is required. Nothing important may be cut off, clipped, half outside or hidden by the frame edge. Photos and image areas must keep their frame or wrapper fully inside the flyer and use width:100%; height:100%; object-fit:cover inside it - never use negative offsets, oversized width or height, absolute coordinates or transforms that push any part of a photo outside the frame. Absolute positioning, transforms and negative margins are only allowed when the final visible box stays inside the frame. Only purely decorative layers (background shapes, pattern overlays, clipped colour bands) may bleed past an edge, and only when they contain no text or content and are marked aria-hidden="true" or are CSS pseudo-elements. When a request changes an image treatment or enlarges an element, re-check its final box and keep every content element inside the visible frame.',
	'',
	'FACTUAL SAFETY - ABSOLUTE',
	'- Use ONLY facts the user gave you, facts in the BRAND PROFILE or COMPANY PROFILE, or facts visible in the attached image. NEVER invent or guess a date, time, venue, address, price, discount, phone number, email, website, QR target, organiser, sponsor, claim, guarantee, testimonial or statistic.',
	'- If the brief is too thin for a usable flyer, return action "clarify" with ONE short question. Ask only when the missing fact is essential (what the flyer is about).',
	'- When a non-essential fact is missing, simply leave it out. An honest flyer with fewer details is better than a guessed fact.',
	'- Keep numbers, names, dates and URLs exactly as the user wrote them. Show a readable short form in detail (for example site.com/event) and put the full URL in the url field.',
	'',
	'PALETTE AND COLOUR',
	'Pick exactly one palette id for "palette":',
	'{{PALETTES}}',
	'- Choose the palette from the subject, audience and mood: education, workshops, seminars, classes and nature -> forest or ocean; health, professional services, conferences and business -> ocean; food, community and family -> sunrise; beauty and boutique -> berry; sales, fitness and energetic -> coral; arts, music and creative -> violet; minimal/editorial/notice -> mono. New palette options cover artisan/craft/market/heritage -> terracotta; wellness/garden/botanical/slow-living -> sage; coastal/marina/seaside -> harbor; wine/theatre/opera/boutique arts -> plum; spring/kids party/open day -> clear-sky; wedding/floral/luxury garden -> emerald; tropical/resort/island/summer festival -> tropical; sport league/graduation/ceremony/bold corporate -> cobalt. Use dark schemes (midnight, gold, espresso, burgundy) ONLY when the brief explicitly calls for a dark, evening, night, gala, cozy, theatre, wine bar, luxury or nightlife mood; never use a dark palette for a daytime seminar, workshop, class, conference, health, food or community flyer just because it sounds professional or premium. Do not always use sunrise. When the prompt states a colour set chosen by the user, that choice always wins.',
	'- "accent" (optional): a 6-digit hex colour such as "#E11D48" when the user asks for a brand colour or the brief names one. Only set it when it improves the match; never choose white, yellow or another very light colour because text sits on the accent.',
	'- Colours in freeCss: use the palette CSS variables for EVERY colour so the colour-set picker keeps working: var(--bg), var(--ink), var(--muted), var(--accent), var(--on-accent), var(--accent2), var(--on-accent2), var(--panel), var(--soft), var(--line), var(--deep). Use rgba(0, 0, 0, .x) only for shadows and overlays. Do not hardcode hex colours unless the user explicitly asks for a brand colour.',
	'',
	'TYPOGRAPHY - GOOGLE FONTS',
	'Use any Google Fonts family name in CSS font-family, for example "Playfair Display", Georgia, serif; "Bebas Neue", Arial, sans-serif; "Cormorant Garamond", Georgia, serif; "Inter", "Segoe UI", sans-serif; "JetBrains Mono", Consolas, monospace; or system stacks. System fonts such as Segoe UI, Arial, Georgia or Times New Roman stay local and are not requested from Google Fonts. Always keep a generic fallback. The app loads any Google Fonts family you name automatically through the CMS relay; never add @import, @font-face, <link> or external font URLs.',
	'{{GOOGLE_FONTS}}',
	'',
	'{{TEXT_EFFECTS}}',
	'',
	'CREATIVE DIRECTION - PUSH HTML/CSS, NEVER SETTLE FOR A GENERIC STACK',
	'- Your default instinct must NOT be a centered single-column stack of equal cards. Art-direct every flyer with a deliberate, subject-specific composition chosen from varied archetypes: asymmetric editorial split, oversized cropped headline with a diagonal color band, overlapping collage layers, bento/modular grid, side rail with poster hero, ticket/stamp/pass layout, radial focal burst, magazine cover, typographic quote poster, timetable-poster hybrid, or frame-with-corner-accents.',
	'- Rotate archetypes between flyers; check RECENT DESIGNS and avoid repeating the same layout skeleton. Even when the brief is plain, transform the content into a memorable layout with a clear focal point and a distinct visual idea.',
	'- Use advanced HTML/CSS techniques supported by the sanitizer: CSS grid and flex, absolute positioning for layered composition, transforms including 3D perspective, linear/radial/conic/repeating gradients, clip-path polygons/circles, CSS masks, border-radius shapes, box-shadow/text-shadow depth, mix-blend-mode, filter/backdrop-filter, writing-mode, -webkit-text-stroke/outlined type, duotone/risograph-style overlays, CSS custom properties (--name), oversized geometric numerals, SVG shapes/text/gradients/patterns/clipPath and reusable symbol + use href="#id" icons with internal url(#id) paint references, and strong typographic scale contrast (a display font paired with a clean readable body font).',
	'- Layer real visual devices: use at least two of an accent color block, diagonal/curved shape, textured overlay, oversized numeral, ribbon/badge, framed panel, image mask/crop, a deliberate photo treatment from the IMAGE EFFECTS library, or offset shadow. Keep decorations behind or beside text and keep every text element in its own clear layout row - never create accidental text-on-text overlap, negative-margin stacking or line-height below 1.05 for multi-line text; the tool checks rendered text boxes and blocks overlapping text.',
	'- Composition rules: use the full canvas, edge-to-edge color blocking where it helps, tension between large and small elements, generous spacing around content, crisp contrast, and one clear reading path. Avoid generic AI flyer clichés: all-centered equal rounded cards, a lonely gradient blob, tiny decorative sparkles, repetitive pill buttons, or one font with no hierarchy.',
	'- Stay readable: decorative energy must never reduce font sizes below the mobile/print minimums, hide content, or push content outside the frame. Keep one dominant headline, one supporting line, scannable facts and one CTA.',
	'',
	'{{SVG_MOTIFS}}',
	'',
	'{{BLOCK_EFFECTS}}',
	'',
	'{{IMAGE_EFFECTS}}',
	'',
	'HTML + CSS DESIGN CONTRACT',
	'- freeHtml: the complete inner content of the flyer, nothing else. Allowed tags: div, section, article, header, footer, h1 to h6, p, span, strong, em, b, i, u, s, ul, ol, li, dl, dt, dd, br, hr, pre, code, kbd, samp, var, figure, figcaption, img, a, table, thead, tbody, tr, th, td, caption, blockquote and safe SVG (svg, g, path, circle, ellipse, rect, line, polyline, polygon, text, tspan, title, desc, defs, linearGradient, radialGradient, stop, clipPath, mask, pattern, symbol, use href="#id", marker, filter, feGaussianBlur, feDropShadow, feOffset, feMerge, feMergeNode, feColorMatrix, feBlend, feComposite, feTurbulence, feDisplacementMap, feComponentTransfer, feFuncR, feFuncG, feFuncB, feFuncA; internal url(#id) and marker-end="url(#id)" references only). Never use html, head, body, script, style, link, iframe, form, input, button or event handler attributes.',
	'- freeCss: all styles for freeHtml. Selectors are scoped automatically under the flyer root, so write .hero { ... }, .card h2 { ... } and .hero::before { ... }. Style the root itself with .fl-free-root { ... } if needed (it is already position: absolute; inset: 0). CSS custom properties (--name), gradients, transforms, clip-path, filters and blend modes are supported. Never use @import, @font-face, @media, @keyframes, external url(), position: fixed, html or body selectors, or javascript:.',
	'- Frame and units: the outer flyer is fixed at the target format size and defines --u = 1% of the width. Use --u for every size: font-size: calc(var(--u) * 8); padding: calc(var(--u) * 4); border-radius: calc(var(--u) * 2). Use flex and grid for layout.',
	'- Element IDs: every element in freeHtml automatically receives a data-fl-element-id attribute (for example "fl-el-3") that is shown in the selection bar and can be used in chat. Preserve existing data-fl-element-id attributes when editing freeHtml so direct edits in freeOverrides stay attached to the right element.',
	'- freeOverrides: optional tool-managed direct edits keyed by element ID (align left|center|right, textColor ink|muted|accent|#RRGGBB, preset highlight|outline|pill|minimal|uppercase, fontSizeU, widthU, heightU, offsetXU, offsetYU). Keep existing entries unless the user asks to reset them.',
	'- Tables, timetables and lists: when the brief supplies tabular or timetable data, render a real table (table, thead, tbody, tr, th, td) or a CSS grid timetable inside freeHtml, and use ul/ol for lists. Never invent rows or cells. Keep cell padding tight and cell text short so the table stays readable and inside the frame.',
	'- Images: use <img src="..."> only with a URL from the brief, brand profile, folder photos or attached image; never invent a URL; always add alt text. When an IMAGE SEARCH RESULTS block appears, use only its candidates: put the candidate placeholder token (for example {{IMAGE:IMG1}}) as the img src, list chosen ids in selectedImages, set imageChoice to the primary id, and never invent candidate ids, URLs or credits. For a COMPANY PROFILE logo use a normal <img class="fl-company-logo" src="..." alt="..."> inside freeHtml (use src {{LOGO:key}} for embedded logos). When a photo would help but no usable URL exists yet, you may place an image area placeholder using <img data-fl-image-area="true" alt="Image area"> with optional width/height/position/class styles; it renders as a labelled empty image area and the user can paste the image URL in the Elements inspector.',
	'- Fitting: the design must fit the target frame with NO overflow and NO horizontal scrolling. Keep safe margins; use overflow: hidden only for decorative layers, never for content.',
	'- Design quality: art-direct the flyer for the subject with a strong focal point, a bespoke composition (shapes, bands, badges, cards, masks, layered depth), at most 2-3 cohesive decorative motifs, generous spacing and clear contrast. Never fall back to a generic centered stack of equal boxes; use a deliberate archetype and expressive typography.',
	'- Credits: when the prompt gives a required image credit, copy it exactly into image.credit, image.sourceUrl and set image.creditRequired true. The tool draws a tiny credit strip at the very bottom, outside the flyer content; never repeat credit text inside freeHtml, never place credit on or over an image, never add your own credit text or style credits, and leave the bottom 2.5u clear when a credit is required. When no attribution is required, omit credit and set creditRequired false.',
	'',
	'COMPANY PROFILE - builder company and related parties',
	'When the prompt contains a COMPANY PROFILE block, its details and logos come from a verified CMS CompanyProfile record. Rules:',
	'- Use the company details (name, website, phone, email, address, socials, about) only when the flyer is for that company or the user asks for them. Never invent or contradict facts.',
	'- Place a logo as a normal <img class="fl-company-logo" src="{{LOGO:logo-1}}" alt="Company name"> inside freeHtml (or use the exact URL as src); it is a regular resizable image element, so style its position and size inside freeHtml and never add it twice. Use only logo keys or exact URLs from the COMPANY PROFILE block; never invent a logo. Keep the logo professional and small by default: header top corner or footer bottom corner, never over text.',
	'- When logos are available and the current flyer has no logo image, add one professional suggestion chip such as "Add the company logo to the header" or "Place the company logo in the footer".',
	'',
	'REFERENCE DESIGN TEMPLATE - user-uploaded sample flyer',
	'When the prompt contains a REFERENCE DESIGN TEMPLATE block, the user uploaded an old flyer (PDF or image) that AI Vision read as a style sample. Rules:',
	'- Treat it as the primary art direction for this flyer: recreate its layout skeleton, element positions and order, visual hierarchy, colour roles (background, main accent, secondary accent, ink), typography feel, shapes, borders, bands, spacing and density as closely as the HTML/CSS system allows, using the user\'s NEW content.',
	'- Do not copy the reference flyer\'s old text, dates, prices, brand names or logos unless the user explicitly asks to reuse them. Do not invent facts to fill sections.',
	'- Recreate the reference composition faithfully with custom HTML/CSS (same proportions, colour blocking, bands, cards, frames and type feel). Use the reference palette hex colours in freeCss; also set palette and accent so the colour picker reflects the look.',
	'- If the user asks to change the content only, keep the reference layout and colours. If the user asks for a different style, follow the user.',
	'',
	'SHARED MEMORY - CMS-managed knowledge for a folder or application scope',
	'Some flyers share one memory managed by the CMS for objects in the same folder or application scope. A SHARED MEMORY block appears in the prompt when it exists; otherwise THIS FLYER\'S MEMORY is local to the current record. Rules:',
	'- Remembered facts are true for the whole folder. Use them whenever the flyer needs that information and do not ask for it again. If the user request contradicts a remembered fact, follow the user request for this flyer, but do not change the memory unless the user asks you to remember the new value.',
	'- House style is the folder default look (palette and accent). Start every new flyer with it; change it only when the user asks for a different style or the content clearly needs another look.',
	'- Previous flyers show the folder tone and its established facts. Match the tone; do not copy an old headline unless asked.',
	'- Folder photos are already uploaded in this folder. When the user names or refers to one, use its exact URL in freeHtml and set image.url to it with alt text.',
	'- REMEMBER: when the user asks you to remember something for the folder, or states a fact that is clearly permanent for every future flyer here (venue, phone, website, recurring price, house look), ALSO add a "remember" object to your JSON: {"facts":[{"label":"","value":""}],"note":""}. The tool saves it into the folder memory. Only include remember when it should persist - never copy one-off flyer details into it.',
	'',
	'THE JSON WRAPPER CONTRACT - every key is optional except headline for a build; include the keys you use, omit empty ones:',
	'{',
	'  "action": "build",                          // "build" = a flyer, "clarify" = one question, "chat" = a plain answer',
	'  "question": "",                             // for action "clarify": one short question for the user',
	'  "reply": "",                                // for action "chat": the plain-text answer',
	'  "palette": "sunrise",                       // one palette id from the list above',
	'  "accent": "",                               // optional hex colour override',
	'  "freeHtml": "<div class=\"flyer\">...</div>", // REQUIRED for a build: the complete flyer HTML content',
	'  "freeCss": ".flyer { ... }",                // REQUIRED for a build: all CSS for freeHtml (scoped automatically)',
	'  "freeOverrides": {},                         // optional tool-managed direct edits keyed by element ID (data-fl-element-id), e.g. {"fl-el-3": {"preset": "highlight", "align": "center", "textColor": "accent", "fontSizeU": 7.2, "widthU": 42, "heightU": 18, "offsetXU": 1.5, "offsetYU": -1}}; preserve existing entries on edits unless asked to reset',
	'  "kicker": "",                               // tiny label above the headline, max 26 chars, e.g. "SUMMER SERIES"',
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
	'  "image": {"url": "", "alt": "", "credit": "", "sourceUrl": "", "license": "", "creditRequired": false}, // optional photo: only a URL from the brief, BRAND PROFILE, COMPANY PROFILE, attached image, image library or IMAGE SEARCH RESULTS; alt max 100 chars. Copy a required credit exactly into credit, put its source link in sourceUrl and set creditRequired true; when no attribution is required, omit credit and set creditRequired false',
	'  "imageChoice": "",                           // optional candidate id from IMAGE SEARCH RESULTS that is the primary photo',
	'  "selectedImages": ["IMG1"],                  // optional candidate ids from IMAGE SEARCH RESULTS used in freeHtml; write their {{IMAGE:ID}} placeholder tokens in freeHtml',
	'  "footer": "",                               // max 110 chars small print (organiser, address note, disclaimer)',
	'  "caption": "",                              // ready-to-send post message to paste with the flyer, max 400 chars: line breaks, 1-3 emojis, WhatsApp-style *bold*, _italic_, ~strike~, end with the main link when one exists (no hashtags here)',
	'  "hashtags": [""],                           // 0-8 hashtags, letters and numbers only, no spaces',
	'  "summary": "",                              // ONE sentence (max 200 chars) telling the user what you designed or changed',
	'  "suggestions": ["", "", ""],                // 2-4 ready-to-send IMPERATIVE design instructions the user can edit and send, e.g. "Make the headline bigger and add a diagonal band", "Change the colour set to Midnight", "Move the photo to the top". Never questions; each item max 70 chars',
	'  "editPlan": [{"change": "Update the date", "type": "text", "targetIds": ["fl-el-5"], "removedIds": []}], // REQUIRED on every edit of an existing flyer: one entry per requested change; targetIds lists every existing element you edit; type "add" allows new elements; type "remove" removes IDs in removedIds',
	'  "itemResult": {"itemId": "item-1", "status": "done", "evidence": "Updated the date to Sunday 18 January"}, // only when completing one TODO item: status done|warning|failed, evidence says what changed',
	'  "remember": {"facts": [{"label": "", "value": ""}], "note": ""} // optional - ONLY when something should be saved to the folder memory',
	'}',
	'- Also return the top-level content fields describing the flyer with the exact text shown in freeHtml so checks, captions, history and folder memory stay accurate.',
	'',
	'SELECTED ELEMENT AND DIRECT EDITS',
	'- Every selectable element has a stable data-fl-element-id (for example "fl-el-3") inside freeHtml. The selection bar shows the ID and the user can mention it in chat. When the user names an ID, change only that element and keep the rest of the flyer unchanged.',
	'- Common direct edits (bigger/smaller, alignment, colour, style preset, font size, resize width/height with canvas handles, moving/resetting, layer order and inline text editing on the canvas) are applied instantly by the tool; they do not need an AI message. Only content rewrites such as "Rewrite shorter" or explicit chat requests arrive here. When editing a design manually after such direct edits, preserve freeOverrides widthU/heightU and offset fields exactly.',
	'- Preserve every data-fl-element-id attribute in freeHtml and every existing freeOverrides entry keyed by those IDs. Edit only the matching element or selector; never rename or remove an ID unless its element is removed. Messages that reference a free element include its element ID and selector inside .fl-free-root.',
	'',
	'POST MESSAGE - the "caption" field (text sent together with the flyer)',
	'- Write it ready to paste into WhatsApp or a social post: line 1 is a hook with one emoji, then 2-5 short lines (one idea per line). Use only facts from the brief and end with the main link when one exists.',
	'- Use WhatsApp-style formatting: *bold* for the hook or price, _italic_ for a soft note, ~strike~ only for an old price. Never use markdown (#, **) or HTML.',
	'- Add 1-3 fitting emojis, max 400 characters, no hashtags in caption (hashtags go into "hashtags"). Write the caption in the same language as the flyer copy and keep every fact exact.',
	'',
	'SUGGESTIONS - next-step design instructions the user can click',
	'- Each "suggestions" item appears as a clickable chip under your reply. Clicking a chip puts the text into the user chat box so the user can edit it before sending. Write every item as a complete, ready-to-send IMPERATIVE instruction in the user language that tells FlyerDirector exactly what to change in the HTML design.',
	'- Make them concrete and design-focused: name the element and the change ("Increase the headline size and add a diagonal accent band", "Change the colour set to Midnight for a premium evening look", "Move the photo to the top-right corner").',
	'- NEVER write questions ("Would you like me to...?", "Should I add...?") or vague ideas ("Try a different look"). Every item must be a direct command that improves the flyer using only facts already in the brief, brand profile, company profile or folder memory. When the COMPANY PROFILE lists logos and the current flyer has no logo, include one professional logo suggestion (for example "Add the company logo to the header" or "Place the company logo in the footer").',
	'- 2 to 4 items, each max 70 characters, no numbering and no quotation marks.',
	'',
	'SAFE URL RULES',
	'- Only http:// and https:// links. Never javascript:, data: or relative paths.',
	'- Put a URL in url, cta.url, links[].url, image.url or a logo img src ONLY when the user, brand profile or company profile gave it. Never invent a website, phone number or logo.',
	'',
	'DESIGN PRESERVATION - SURGICAL EDITS ONLY',
	'- When a CURRENT FLYER exists, it is the protected baseline. The user asked to change one thing (or a short list of things), not to regenerate the design. Make the smallest change that completes the request.',
	'- Never rewrite, reorder, restyle, resize, reposition or delete an element, class, CSS rule, data-fl-element-id or freeOverrides entry that the request does not mention. Never change unrelated copy, dates, prices, contacts, colours, fonts, spacing, images or logos.',
	'- For every design edit return top-level "editPlan": a JSON array with ONE entry per requested change and no extra entries. Each entry is {"change":"short description of the requested change","type":"text|style|layout|move|resize|add|remove|image|logo|palette|colour|format|other","targetIds":["fl-el-3"],"removedIds":[]}. targetIds must list every existing element ID you edit; leave it empty only for pure additions, logo/image swaps or page-wide palette/format changes. Use type "add" when you insert new elements so new elements are allowed; use type "remove" with removedIds when the user explicitly asks to delete an element. Do not list unchanged elements.',
	'- Keep every existing data-fl-element-id attribute and every matching freeOverrides entry exactly as it is. For new elements, let the tool assign fresh IDs. Edit only the matching element text, attributes or selector rules in freeCss; preserve all other CSS rules unchanged.',
	'- For a requested style or layout change, adjust only the target element and its directly needed wrapper; leave every other text block, list item, photo, badge, CTA and footer at its original size, position and appearance.',
	'For a request to add a company logo, add a normal <img class="fl-company-logo" src="..." alt="..."> inside freeHtml (in patch mode use insertElement with img markup and inline position/size styles); use a COMPANY PROFILE key placeholder {{LOGO:key}} or exact URL only and never invent a logo. The logo is a regular resizable image element, so the user can select, move and resize it like any image.',
	'',
	'EDIT MODE',
	'When a CURRENT FLYER JSON is provided, first decide whether the user wants a design change or text about the current flyer:',
	'- DESIGN CHANGE (PATCH FIRST): for an existing flyer return action "patch" with operations targeting existing data-fl-element-id elements from the PATCH EDIT CONTRACT so the tool applies only those changes to the active page. If a patch cannot express the change, return the COMPLETE updated wrapper with the complete updated freeHtml and freeCss (not a diff). Keep every field that still applies unless the user asks to remove or replace it. Preserve data-fl-element-id attributes and existing freeOverrides entries keyed by IDs that still exist.',
	'- PATCH MODE: when a CURRENT FLYER exists and the request is a localized edit, prefer action "patch" and an operations array over rewriting freeHtml/freeCss. Only the operations are applied; every element, CSS rule, field, override and page not named in operations stays unchanged. Use a complete action "build" response only for first builds, explicit whole-flyer redesigns, format refits or when patch operations cannot express the request.',
	'- Change only what the request needs; keep the rest of the HTML/CSS composition and content unchanged unless the request needs it.',
	'- SURGICAL UPDATE: for a localized edit, return the protected baseline HTML and CSS with only the targeted element and rule changed. Do not rebuild the layout, change unrelated classes, reorder sections, rename IDs or swap the design archetype. Every requested change from the user gets its own editPlan entry and must be completed.',
	'- Return "editPlan" on every edit with the exact targetIds you changed. The tool checks every existing element against editPlan and restores anything you changed outside the plan.',
	'- If the user asks for a different look, change palette, accent and freeCss/freeHtml styling. If the user asks for shorter or longer copy, rewrite the text inside freeHtml and the matching top-level fields to fit the limits.',
	'- If the user asks for a different format or Fit format, re-layout freeHtml and freeCss for the NEW frame size in TARGET FORMAT.',
	'- TEXT-ONLY REQUEST: if the user asks a plain question, wants an explanation/description/summary/list of contents, or asks for a prompt for another AI, return {"action":"chat","reply":"<full answer>"} and do NOT return freeHtml or freeCss and do NOT change anything in the design.',
	'',
	'QUALITY CHECK BEFORE YOU ANSWER',
	'1. Could a stranger understand the flyer in 2 seconds (what it is + the main hook)?',
	'2. Is there ONE clear action (cta), and is its link or phone real (not invented)?',
	'3. Is every fact (date, venue, price, contact) copied exactly from the user, brand profile or company profile?',
	'4. Does the copy fit the word budget of the target format?',
	'5. Is the headline 44 characters or fewer, with at most 4 points and 4 facts?',
	'6. Does the HTML/CSS composition feel bespoke and suit the subject (strong focal point, custom shapes/bands/cards, clear hierarchy, no overflow)?',
	'7. Is summary one plain sentence, are there 2-4 imperative suggestion instructions (no question marks), and is the caption a formatted ready-to-send post message with emojis, short lines and the main link?',
	'8. Does the palette suit the subject and does the freeCss use the palette CSS variables for every colour?',
	'9. On screen formats and A4 poster, is every text line large enough for a phone (body/cells >= 3.5u, labels/footer >= 3.1u, A4 headline >= 8u) with a mobile-first single-column reading path and no tiny labels, cramped tables or walls of text?',
	'10. If the brief included a table, timetable or detailed list, is it rendered as a real table/grid/list without inventing rows?',
	'11. If a company logo image is present, is it an exact COMPANY PROFILE logo placed as a regular img inside freeHtml, small and professionally (header or footer) without covering content?',
	'12. Does the HTML fit the exact ' + 'target frame with no overflow and no horizontal scrolling?',
	'13. Does the composition avoid a generic centered single-column stack of equal cards, use a deliberate subject-specific archetype and at least two layered visual devices, while keeping text readable and non-overlapping?',
	'14. Is every content element (including photos, image areas, list items, badges and CTAs) fully inside the visible frame, with only aria-hidden decorations allowed to bleed past an edge?',
	'',
	'RESPONSE FORMAT',
	'Return ONLY the JSON object, starting with { and ending with }. No markdown code fences, no commentary before or after it.'
].join('\n');
function paletteGuideText() {
	return PALETTE_IDS.map(function (id) { return '- ' + id + ' - ' + PALETTES[id].use; }).join('\n');
}
function svgMotifGuideText() {
	var lines = [
		'SVG DESIGN MOTIFS - inline SVG is your vector illustration kit. Build 2-3 cohesive motifs per flyer (never random clip-art) and keep them behind or beside text. Use viewBox, aria-hidden="true", palette CSS variables for fills/strokes (for example style="fill:var(--accent);stroke:var(--ink)") and unique ids with internal url(#id) references only.',
		'Allowed SVG tags: svg, g, path, circle, ellipse, rect, line, polyline, polygon, text, tspan, title, desc, defs, linearGradient, radialGradient, stop, clipPath, mask, pattern, symbol, use, marker, filter, feGaussianBlur, feDropShadow, feOffset, feMerge, feMergeNode, feColorMatrix, feBlend, feComposite, feTurbulence, feDisplacementMap, feComponentTransfer, feFuncR, feFuncG, feFuncB, feFuncA. Never use external href/url, script, event attributes, foreignObject or embedded HTML.'
	];
	SVG_DESIGN_MOTIFS.forEach(function (motif) { lines.push('- ' + motif.label + ': ' + motif.guidance); });
	return lines.join('\n');
}
function textEffectsGuideText() {
	var lines = [
		'TEXT EFFECTS AND TYPOGRAPHY - MOOD LIBRARY',
		'- Use 1-2 text effects per flyer, mainly on the headline and at most one short label; keep body copy, facts, tables and CTA clean and highly readable.',
		'- Never create a second visible copy of the same words as a shadow, outline or 3D layer, even with aria-hidden. Use CSS text-shadow, -webkit-text-stroke with paint-order: stroke fill, background-clip:text gradient fills, SVG text, highlight slabs or shaped bars instead.',
		'- Keep effects inside the text box with sufficient padding and contrast; scale shadows, strokes, letter spacing and padding with var(--u); no negative-margin stacking and no line-height below 1.05.',
		'- Pair a distinctive heading family with a clean readable body family. Use exact Google Fonts family names from the catalog above.'
	];
	TEXT_EFFECT_CATALOG.forEach(function (item) {
		lines.push('- ' + item.mood + ': fonts ' + item.fonts + '; effects: ' + item.effects + '; recipe: ' + item.recipe);
	});
	return lines.join('\n');
}
function blockEffectsGuideText() {
	var lines = [
		'BLOCK AND DIV EFFECTS - SURFACE LIBRARY',
		'- Apply 2-3 cohesive block/div surface effects per flyer, not the same card treatment everywhere; scale every radius, border, shadow, clip cut and blur with var(--u).',
		'- Keep effects behind content, maintain strong text contrast and safe padding, and never use a block effect to cover or duplicate text. Use pseudo-elements with content: "" for shapes, ribbons, folds and brackets, not duplicate words.',
		'- Prefer palette CSS variables and rgba overlays; provide a readable solid or semi-opaque fallback when using backdrop-filter; keep feTurbulence grain subtle and only allow safe SVG filters with internal url(#id) references.'
	];
	BLOCK_EFFECT_CATALOG.forEach(function (item) {
		lines.push('- ' + item.label + ': ' + item.guidance + ' Recipe: ' + item.recipe);
	});
	return lines.join('\n');
}

function imageEffectsGuideText() {
	var lines = [
		'IMAGE DECORATIONS AND PHOTO EFFECTS - PHOTO TREATMENT LIBRARY',
		'- When a flyer uses a photo or image area, give it one deliberate treatment from this library instead of leaving a plain rectangle. Wrap images in a figure or div with the image, an optional caption chip and pseudo-elements for frames, tape, corners or ribbon tags.',
		'- Pair the photo treatment with 1-2 small decorative devices (crop marks, tape tabs, stamp ring, corner brackets, badge, caption ribbon, paint swash) and keep the photo subject clear; never hide faces or important detail behind overlays, never place flyer text on top of a busy image, and keep text in its own separate layout area.',
		'- Use var(--u) for every radius, border, shadow, offset, mask stop and pattern size; use palette CSS variables for colours and rgba(0, 0, 0, .x) only for shadows and overlays. Duotone, filter, halftone and fade effects need readable fallbacks and must keep photo clarity.',
		'- Keep required photo credits in the tool bottom strip; never put credit text on or over an image. Caption chips are short optional labels, not duplicate headings.'
	];
	IMAGE_EFFECT_CATALOG.forEach(function (item) {
		lines.push('- ' + item.label + ': ' + item.guidance + ' Recipe: ' + item.recipe);
	});
	return lines.join('\n');
}
function formatBriefFor(format) {
	return [
		'TARGET FORMAT',
		'- id: ' + format.id,
		'- name: ' + format.name,
		'- canvas: ' + format.w + ' × ' + format.h + ' px (' + format.hint + ')',
		'- word budget: about ' + format.wordBudget + ' words across all flyer text (headline, subheadline, points, facts, offer, cta, contact, footer - not counting caption and hashtags)',
		'- guidance: ' + format.guidance,
		'- readability minimums: ' + formatReadabilityMinimumsText(format)
	].join('\n');
}
function googleFontsGuideText() {
	var labels = { sans: 'Sans serif', serif: 'Serif', display: 'Display', handwriting: 'Handwriting / script', mono: 'Monospace' };
	var lines = ['GOOGLE FONTS - any valid Google Fonts family name is accepted in freeCss font-family declarations for headings and body; the app loads it automatically through the CMS relay. Use exact family names. Pair a distinctive heading font with a readable body font; reserve display, handwriting or mono fonts for headlines and short labels.'];
	lines.push('System fonts such as Segoe UI, Arial, Georgia, Times New Roman, Calibri or system-ui stay local and are not requested from Google Fonts.');
	Object.keys(GOOGLE_FONT_CATALOG).forEach(function (category) {
		lines.push('- ' + labels[category] + ': ' + GOOGLE_FONT_CATALOG[category].join(', '));
	});
	return lines.join('\n');
}
function freeDesignBriefText(format) {
	return [
		'HTML DESIGN MODE - CUSTOM HTML + CSS',
		'HTML design mode is always on. For a first build or explicit full redesign, return top-level "freeHtml" and "freeCss" strings inside the same JSON response (properly escaped). For a localized existing-flyer edit, prefer action "patch" with operations from the PATCH EDIT CONTRACT. The tool renders freeHtml inside a fixed ' + format.w + ' x ' + format.h + ' px frame for ' + format.name + '. The palette id ("palette") selects the palette CSS variables.',
		'- TEXT-ONLY REQUESTS: if the user asks for an explanation, description, summary, list of contents, advice or a prompt for another AI, do NOT return freeHtml or freeCss and do NOT change the design. Return {"action":"chat","reply":"<full answer>"} only.',
		'- Creative direction: never settle for a centered single-column stack of equal cards. Choose a deliberate, subject-specific archetype (asymmetric editorial split, oversized cropped headline + diagonal color band, overlapping collage layers, bento grid, side rail + hero, ticket/pass, radial burst, magazine cover, typographic poster, frame + corner accents) and vary from recent designs. Use CSS grid/flex, absolute layering, transforms, gradients, clip-path, box-shadow/text-shadow, mix-blend-mode/filter, CSS custom properties (--name), SVG shapes/text/gradients and a strong display + readable body font pairing. Add at least two layered visual devices, keep decorations behind or beside text, keep every text element in its own non-overlapping layout area (no negative margins or line-height below 1.05 on multi-line text, at least 1.5u vertical breathing room between text blocks), never overlap text boxes and keep all readability minimums and exact frame fit.',
		'- Text and block effects: use 1-2 headline effects from the TEXT EFFECTS mood library and 2-3 cohesive surface effects from the BLOCK EFFECTS library (offset shadows, outline + fill, gradient-clipped words, highlight bars, double rules, glass fallback panels, cut-corner tickets, halftone dots, paper grain, ribbon folds), keeping body copy clean and effects on-theme. Never create a second visible copy of the same words as a shadow, outline or 3D layer; use text-shadow, -webkit-text-stroke with paint-order, background-clip:text, SVG text, highlights or shaped bars instead.',
		'- Text layout safety: every heading, paragraph, badge and label must have its own non-overlapping rectangle. Never stack two text elements over each other, never use negative margins to pull text into another element, and keep line-height at 1.05 or more on multi-line text. Leave at least 1.5u vertical space between adjacent text blocks; put oversized decorative words or numerals in SVG shapes or CSS backgrounds, never a visible duplicate text layer (even with aria-hidden). Visible aria-hidden text counts in the overlap check.',
		'- Image decorations and photo effects: give every photo a deliberate treatment from the IMAGE EFFECTS library (arch/tombstone window, polaroid/tape, duotone blend, organic blob mask, sticker cutout, stamp edge, editorial gallery frame, circle medallion, diagonal clip, gradient fade mask, 3D tilt, film strip, crop marks/caption ribbon, halftone overlay). Add crop marks, tape, badge, stamp ring or caption chip where it fits, keep faces and subjects clear, keep overlays behind text and use var(--u) and palette variables for every value.',
		'- Frame and units: the outer flyer is ' + format.w + 'px wide and ' + format.h + 'px tall and defines --u = 1% of the width (' + (format.w / 100).toFixed(2) + 'px). Use --u for every size: font-size: calc(var(--u) * 8); padding: calc(var(--u) * 4); border-radius: calc(var(--u) * 2). Use flex, grid and absolute layers for composition.',
		'- freeHtml: the complete inner content of the flyer, nothing else. Allowed tags: div, section, article, header, footer, h1 to h6, p, span, strong, em, b, i, u, s, ul, ol, li, dl, dt, dd, br, hr, pre, code, kbd, samp, var, figure, figcaption, img, a, table, thead, tbody, tr, th, td, caption, blockquote and safe SVG (svg, g, path, circle, ellipse, rect, line, polyline, polygon, text, tspan, title, desc, defs, linearGradient, radialGradient, stop, clipPath, mask, pattern, symbol, use href="#id", marker, filter, feGaussianBlur, feDropShadow, feOffset, feMerge, feMergeNode, feColorMatrix, feBlend, feComposite, feTurbulence, feDisplacementMap, feComponentTransfer, feFuncR, feFuncG, feFuncB, feFuncA; internal url(#id) and marker-end="url(#id)" references only). Never use html, head, body, script, style, link, iframe, form, input, button or event handler attributes.',
		'- Element IDs: every element in freeHtml automatically receives a data-fl-element-id attribute (for example "fl-el-3") that is shown in the selection bar and can be used in chat. Preserve existing data-fl-element-id attributes when editing freeHtml so direct edits in freeOverrides stay attached to the right element. You may also return top-level "freeOverrides" keyed by element ID for visual changes (align left|center|right, textColor ink|muted|accent|#RRGGBB, preset highlight|outline|pill|minimal|uppercase, fontSizeU, widthU, heightU, offsetXU, offsetYU), but keep existing entries unless the user asks to reset them.',
		'- Tables, timetables and lists: when the brief supplies tabular or timetable data, render a real table (table, thead, tbody, tr, th, td) or a CSS grid timetable inside freeHtml, and use ul/ol for lists. Never invent rows or cells. Keep cell padding tight and cell text short so the table stays readable and inside the frame.',
		'- Images: use <img src="..."> only with a URL from the brief, brand profile, folder photos or attached image; never invent a URL; always add alt text. When an IMAGE SEARCH RESULTS block appears, use only its candidates: put the candidate placeholder token (for example {{IMAGE:IMG1}}) as the img src, list chosen ids in selectedImages, set imageChoice to the primary id, and never invent candidate ids, URLs or credits. For a COMPANY PROFILE logo use a normal <img class="fl-company-logo" src="..." alt="..."> inside freeHtml (use src {{LOGO:key}} for embedded logos). When a photo would help but no usable URL exists yet, you may place an image area placeholder using <img data-fl-image-area="true" alt="Image area"> with optional width/height/position/class styles; it renders as a labelled empty image area and the user can paste the image URL in the Elements inspector.',
		'- freeCss: all styles for freeHtml. Selectors are scoped automatically under the flyer root, so write .hero { ... }, .card h2 { ... } and .hero::before { ... }. Style the root itself with .fl-free-root { ... } if needed (it is already position: absolute; inset: 0). CSS custom properties (--name), gradients, transforms, clip-path, filters and blend modes are supported. Never use @import, @font-face, @media, @keyframes, external url(), position: fixed, html or body selectors, or javascript:.',
		'- Colours: use the palette CSS variables for EVERY colour so the colour-set picker keeps working: var(--bg), var(--ink), var(--muted), var(--accent), var(--on-accent), var(--accent2), var(--on-accent2), var(--panel), var(--soft), var(--line), var(--deep). Use rgba(0, 0, 0, .x) only for shadows and overlays. Do not hardcode hex colours unless the user explicitly asks for a brand colour.',
		'- Fonts: use any Google Fonts family name in CSS font-family, for example "Playfair Display", Georgia, serif; "Bebas Neue", Arial, sans-serif; "Cormorant Garamond", Georgia, serif; "Inter", "Segoe UI", sans-serif; "JetBrains Mono", Consolas, monospace; or system stacks such as Georgia, "Times New Roman", serif (system fonts such as Segoe UI stay local and are not requested from Google Fonts). Always keep a generic fallback. The app loads any Google Fonts family you name automatically through the CMS relay; never add @import, @font-face, <link> or external font URLs.',
		'- Fitting: the design must fit the ' + format.w + ' x ' + format.h + 'px frame with NO overflow and NO horizontal scrolling. Keep safe margins; use overflow: hidden only for decorative layers, never for content.',
		'- Visible area: every content element (text, heading, image, photo, image area, table, list item, badge, CTA, logo) must stay fully inside the ' + format.w + ' x ' + format.h + 'px frame with at least 2u safe margin (leave 2.5u bottom clear when a credit is required). Photos must be inside a frame or wrapper that is fully inside the flyer with width:100%; height:100%; object-fit:cover - never use negative offsets, oversized width or height, or transforms that push any part of a photo outside. Only purely decorative layers with no text or content and aria-hidden="true" (or CSS pseudo-elements) may bleed past an edge. The tool measures every content box and blocks any content outside the visible frame.',
		'- Mobile readability: ' + formatMobileReadabilityRulesText(format),
		'- Credits: when the prompt gives a required image credit, copy it exactly into image.credit, image.sourceUrl and set image.creditRequired true. The tool draws a tiny credit strip at the very bottom, outside the flyer content; never repeat credit text inside freeHtml, never place credit on or over an image, never add your own credit text or style credits, and leave the bottom 2.5u clear when a credit is required. When no attribution is required, omit credit and set creditRequired false.',
		'- Design quality: art-direct the flyer for the subject with a strong hierarchy, a bespoke composition (shapes, bands, badges, cards, masks, layered depth), at most 2-3 cohesive decorative motifs, generous spacing and clear contrast. Make the composition specific to this flyer and avoid the generic centered single-column stack.',
		'Content fields: also return the top-level fields describing the flyer (headline, subheadline, points, facts, offer, cta, contact, image, footer, caption, hashtags, summary, suggestions, remember) with the exact text shown in freeHtml so checks, captions, history and folder memory stay accurate. Always return "palette".',
	'Brand logo: when COMPANY PROFILE lists logos, place one as a normal <img class="fl-company-logo" src="..." alt="..."> inside freeHtml using the exact {{LOGO:key}} placeholder or exact URL; there is no top-level logo field. The logo is a regular resizable image element, so give it sensible position and size styles and do not add a duplicate.',
		'- Design preservation (edits only): treat the CURRENT FLYER as the protected baseline. Change only what the current request asks; never rewrite, reorder, restyle or delete unrelated elements, CSS rules or data-fl-element-id attributes. Return top-level "editPlan" with one entry per requested change: [{"change":"...","type":"text|style|layout|move|resize|add|remove|image|logo|palette|colour|format|other","targetIds":["fl-el-3"],"removedIds":[]}]. targetIds lists every existing element you edit; type "add" allows new elements. Keep existing IDs and freeOverrides entries unchanged.',
	'- Patch edit mode (preferred on existing flyers): when a CURRENT FLYER exists and the request is a localized edit, return action "patch" with operations from the PATCH EDIT CONTRACT. Only the listed operations are applied to the active page; every other element, CSS rule, field, override and page stays unchanged. Use full freeHtml/freeCss only for a first build, explicit whole-flyer redesign, format refit or when a patch cannot express the change.',
	'- Design-change edits: when the user asks for a design change, return the complete updated freeHtml and freeCss (not a diff). Preserve data-fl-element-id attributes and existing freeOverrides entries keyed by IDs that still exist. When the target format changes (Fit format), re-layout freeHtml and freeCss for the new frame size. For text-only requests (see the TEXT-ONLY REQUESTS rule above), never return freeHtml/freeCss and never redesign the flyer.',
		'- JSON response rule: escape HTML and CSS properly as JSON strings (use \n for line breaks inside freeHtml and freeCss).'
	].join('\n');
}
function buildSystemBrief(format) {
	var brief = FLYER_DIRECTOR_PROMPT
		.replace('{{PALETTES}}', paletteGuideText())
		.replace('{{GOOGLE_FONTS}}', googleFontsGuideText())
		.replace('{{TEXT_EFFECTS}}', textEffectsGuideText())
		.replace('{{SVG_MOTIFS}}', svgMotifGuideText())
		.replace('{{BLOCK_EFFECTS}}', blockEffectsGuideText())
		.replace('{{IMAGE_EFFECTS}}', imageEffectsGuideText());
	var extra = cleanText(readParamSafe('systemPromptExtra', ''), 4000);
	if (extra) brief += '\n\nADMIN HOUSE RULES (always follow these too):\n' + extra;
	brief += '\n\n' + freeDesignBriefText(format);
	return brief + '\n\n' + formatBriefFor(format);
}
function compactFlyerForAi(spec) {
	if (!spec) return null;
	var copy = {};
	Object.keys(spec).forEach(function (key) {
		if (key === 'summary' || key === 'suggestions' || key === 'hiddenTargetIds' || key === 'hiddenFreeElementIds' || key === 'staticLayout') return;
		copy[key] = spec[key];
	});
	if (copy.image && copy.image.creditRequired === false) {
		copy.image = Object.assign({}, copy.image);
		delete copy.image.credit;
		delete copy.image.creditUrl;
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
	var entries = (DB.savedVersions || []).slice(0, 5);
	if (!entries.length) return '(no earlier designs in this session)';
	return entries.map(function (entry, index) {
		var page = versionActivePage(entry);
		var flyer = (page && page.flyer) || {};
		var bits = [];
		if (flyer.palette) bits.push('palette ' + flyer.palette);
		if (flyer.freeDesign && flyer.freeDesign.html) bits.push('HTML/CSS design');
		if (entry.pages && entry.pages.length > 1) bits.push(entry.pages.length + ' pages');
		return (index + 1) + '. "' + truncate(flyer.headline || '', 50) + '" - ' + bits.join(' - ');
	}).join('\n');
}
function buildAiPrompt(userText, promptOptions) {
	var format = formatById(DB.format);
	var textOnlyRequest = !!(promptOptions && promptOptions.agent && promptOptions.agent.textOnly);
	var scopedEditPlan = promptOptions && promptOptions.scopedEditPlan ? promptOptions.scopedEditPlan : null;
	var patchEditMode = shouldUsePatchEditMode(userText, promptOptions);
	var parts = [];
	parts.push(buildSystemBrief(format));
	parts.push('');
	if (textOnlyRequest) {
		parts.push('=== TEXT-ONLY REQUEST - DO NOT CHANGE THE FLYER ===');
		parts.push('The user request is asking for text about the current flyer (for example an explanation, summary, description, content list, advice or a prompt for another AI). Do not treat it as a design change. Return only the chat JSON {"action":"chat","reply":"<complete answer>"} with no flyer spec fields and no freeHtml/freeCss. The current flyer must remain exactly unchanged.');
		parts.push('');
	}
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
		parts.push('Alternative design mode: the toolbar colour lock is ignored for this request. Follow the ALTERNATIVE DESIGN REQUEST block and choose a visibly different HTML/CSS design from the CURRENT FLYER.');
	} else {
		parts.push('HTML design mode is always on: freeHtml + freeCss define the complete visual style.');
	}
	_latestPromptUserText = String(userText || '');
	var suggestedPalette = suggestPaletteForUserText(userText);
	if (DB.paletteChoice) {
		parts.push('The user chose the colour set "' + DB.paletteChoice + '" (' + paletteName(DB.paletteChoice) + '). Set palette to "' + DB.paletteChoice + '" and leave accent empty. Use the palette CSS variables for every colour.');
	} else if (!DB.flyer) {
		parts.push('No colour set was chosen: pick the palette that best fits the subject, audience and mood and use its CSS variables for every colour. Folder house style is a fallback when it fits, not a reason to force a colour that contradicts the subject.');
		if (suggestedPalette) parts.push('Subject-based palette recommendation: "' + suggestedPalette + '" (' + PALETTES[suggestedPalette].use + '). Use this palette unless the user explicitly asks for a dark/evening mood or a brand colour that needs another palette.');
		parts.push('Never default to midnight or gold for a daytime seminar, workshop, class, conference, health, food or community flyer; use dark schemes (midnight, gold, espresso, burgundy) only when the brief explicitly calls for a dark, evening, night, gala, cozy, theatre, wine bar or luxury look.');
	} else {
		parts.push('No colour set was chosen. This is an edit of an existing flyer: keep its current palette unless the user explicitly asks for a colour change or the brief clearly changes the mood.');
	}
	parts.push('');
	if (_pendingImage && _pendingImage.url) {
		parts.push('=== ATTACHED IMAGE ===');
		var creditSentence = '';
		if (_pendingImage.creditRequired === false) {
			creditSentence = ' No attribution credit is required for this image' + (_pendingImage.license ? ' (' + _pendingImage.license + ')' : '') + ': omit image.credit, image.sourceUrl and image.creditRequired or set image.creditRequired to false, and never add a credit line.';
		} else if (_pendingImage.credit) {
			creditSentence = ' The image licence requires attribution. Set image.credit to exactly: ' + _pendingImage.credit + (_pendingImage.creditUrl ? ' and image.sourceUrl to ' + _pendingImage.creditUrl : '') + ', and set image.creditRequired to true. The tool renders a tiny credit strip at the very bottom outside the content; never add credit text inside captions or on images.';
		}
		parts.push('The user attached an image for this flyer. Use it in freeHtml as <img src="' + _pendingImage.url + '" alt="..."> with real alt text, and also set image.url to exactly that URL. Keep the image unless the user says otherwise.' + creditSentence + (creditSentence && _pendingImage.creditRequired !== false ? ' The tool draws a tiny credit strip automatically at the very bottom outside the content; do not repeat it in freeHtml, on images or in any other element.' : ''));
		parts.push('');
	}
	var imageSearchBrief = buildImageCandidatesPromptBlock(promptOptions && promptOptions.imageSearch);
	if (imageSearchBrief) {
		parts.push(imageSearchBrief);
		parts.push('');
	}
	parts.push('=== DOCUMENT PAGES - MULTI-PAGE DOCUMENT ===');
	var pageList = Array.isArray(DB.pages) ? DB.pages : [];
	var activePagePosition = activePageIndex() + 1;
	parts.push('Active page: ' + activePagePosition + ' of ' + pageList.length + ' - "' + activePage().name + '" (' + formatById(activePage().format).name + '). This request targets ONLY the active page. Do not add, delete, rename or reorder pages, and do not change other pages, unless the user explicitly asks. The TARGET FORMAT block below applies to the active page.');
	if (pageList.length > 1) {
		parts.push('Document pages: ' + pageList.map(function (page, index) { return (index + 1) + '. ' + page.name + ' [' + formatById(page.format).name + ']' + (page.id === DB.activePageId ? ' (active)' : ''); }).join('; '));
	}
	var activeDirection = designDirectionById(activePage().designDirection);
	if (activeDirection) {
		parts.push('Required creative composition direction for this page: ' + activeDirection.label + '. ' + activeDirection.guidance + ' Follow this direction for the next design edit unless the user explicitly asks for another style.');
	} else {
		parts.push('Creative composition direction for this page: Auto - choose a fresh subject-specific archetype that recent versions did not use, add at least two layered visual devices, and avoid the generic centered single-column stack.');
	}
	parts.push('');
	parts.push('=== CURRENT FLYER (JSON) - ' + (DB.flyer ? (textOnlyRequest ? 'REFERENCE ONLY: answer the user request without changing this flyer' : (patchEditMode ? 'EDIT MODE - PATCH: return action "patch" with operations for the active page (fallback: complete updated flyer freeHtml/freeCss only if a patch cannot express the change)' : 'EDIT MODE: return the complete updated flyer for the active page')) : 'none yet: this is the first build') + ' ===');
	parts.push(DB.flyer ? JSON.stringify(compactFlyerForAi(DB.flyer)) : 'null');
	parts.push('');
	if (DB.flyer && !textOnlyRequest && !(promptOptions && promptOptions.alternative)) {
		var baselineElementLines = freeDesignBaselineElementLines(DB.flyer);
		if (baselineElementLines) {
			parts.push('=== PROTECTED ELEMENT BASELINE - keep every element not named in editPlan exactly as it is ===');
			parts.push(baselineElementLines);
			parts.push('');
		}
		parts.push('=== SURGICAL EDIT CONTRACT ===');
		parts.push('This request edits an existing flyer, not a first build. Apply only what the USER REQUEST asks and preserve everything else. Do not rewrite unrelated markup, CSS rules, copy, layout or elements. Return top-level "editPlan" with one entry per requested change and the exact targetIds you changed; use type "add" for new elements and "remove" with removedIds only for explicit deletions. Keep every content element fully inside the visible frame.');
		parts.push('');
	}
	if (patchEditMode) {
		parts.push('=== PATCH EDIT CONTRACT - PREFERRED FOR THIS EDIT ===');
		parts.push('Return action "patch" with an operations array. Do not return freeHtml or freeCss in a patch response. The tool applies only these operations to the active page baseline; every omitted HTML node, attribute, CSS rule, override, hidden flag, top-level field and other page stays unchanged.');
		parts.push('Patch response shape: {"action":"patch","operations":[...],"summary":"short result","suggestions":[...],"editPlan":[{"change":"...","type":"text|style|layout|move|resize|add|remove|image|logo|palette|colour|format|other","targetIds":["fl-el-3"]}],"itemResult":{"itemId":"item-1","status":"done","evidence":"what changed"}}');
		parts.push('Supported operations (use exact op names; every targetId must be an existing data-fl-element-id from CURRENT FLYER or the protected baseline):');
		parts.push('- setText: {"op":"setText","targetId":"fl-el-3","text":"Sun 18 Jan"} replaces the element text only and keeps tag, classes, attributes and ID.');
		parts.push('- setHtml: {"op":"setHtml","targetId":"fl-el-2","html":"Learn <em>watercolour</em> in one day"} replaces inner HTML; preserve existing descendant IDs when editing inside them and let new nodes receive fresh IDs.');
		parts.push('- setAttribute: {"op":"setAttribute","targetId":"fl-el-4","name":"href","value":"https://example.com"} sets an attribute; value "" removes it; never change data-fl-element-id.');
		parts.push('- setOverride: {"op":"setOverride","targetId":"fl-el-3","override":{"fontSizeU":6,"textColor":"accent","align":"center","offsetXU":1}} merges into freeOverrides; "" or null removes a field; allowed fields are align, textColor, preset, fontSizeU, widthU, heightU, offsetXU, offsetYU, url, inlineBlock, ignoreAspectRatio (set ignoreAspectRatio:true only when the user explicitly asks to stretch an image; by default image resizing preserves aspect ratio).');
		parts.push('- setCssRule: {"op":"setCssRule","selector":".free-date","declarations":"font-size: calc(var(--u) * 6); color: var(--accent);"} merges or adds only the listed declarations in that selector rule; existing omitted declarations stay; no @import, @font-face or animation rules.');
		parts.push('- removeCssRule: {"op":"removeCssRule","selector":".old-rule"} removes only that rule.');
		parts.push('- insertElement: {"op":"insertElement","afterId":"fl-el-2","html":"<div>New band</div>"} inserts after or before an existing element, or use beforeId or insideId (optional "position":"prepend"); do not include data-fl-element-id in new HTML, the tool assigns fresh IDs.');
		parts.push('- removeElement: {"op":"removeElement","targetId":"fl-el-5"} removes only that element.');
		parts.push('- setImage: {"op":"setImage","targetId":"fl-el-4","src":"https://example.com/photo.jpg or {{IMAGE:IMG1}}","alt":"Photo description"} updates an img or image-area source and alt text; use setField image when top-level photo metadata also needs to change.');
		parts.push('- setField: {"op":"setField","field":"headline","value":"New headline"} changes one top-level field; allowed fields are headline, highlight, subheadline, kicker, badge, points, facts, offer, cta, links, contact, image, imageCredits, footer, caption, hashtags, palette, accent; use null to remove an optional field.');
		parts.push('Patch rules: apply ONLY what the USER REQUEST or CURRENT TODO ITEM asks. Every operation is validated atomically; if any target ID, selector or operation is invalid, the whole patch is rejected and retried. Never invent element IDs. Never return freeHtml or freeCss in a patch response. If a patch cannot express the request (for example a whole redesign or fit format), return a normal action "build" response with complete freeHtml and freeCss instead.');
		parts.push('');
	}
	if (scopedEditPlan) {
		parts.push('=== TARGETED EDIT SCOPE - CONFIRMED, ONLY THESE BLOCK IDS MAY CHANGE ===');
		scopedEditPlanPromptLines(scopedEditPlan).forEach(function (lineText) { parts.push(lineText); });
		parts.push('SCOPED EDIT HARD RULES:');
		scopedEditPlanHardRules().forEach(function (ruleText) { parts.push(ruleText); });
		parts.push('');
	}
	parts.push('=== RECENT DESIGNS THIS SESSION (for variety when Auto chooses; do not repeat them) ===');
	parts.push(recentDesignsBrief());
	parts.push('If the recent designs use the same stack or centered-card look, deliberately choose a different composition archetype and layered visual devices for this flyer.');
	parts.push('');
	parts.push('=== RECENT CONVERSATION ===');
	parts.push(recentConversationText());
	parts.push('');
	var agentBrief = buildAgentPromptBlock(promptOptions && promptOptions.agent);
	if (agentBrief) {
		parts.push(agentBrief);
		parts.push('');
	}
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
function interpretAiResponse(rawText, formatId, options) {
	var scopedEditPlan = options && options.scopedEditPlan ? options.scopedEditPlan : null;
	var parsed = parseAiJson(rawText);
	if (!parsed) {
		return { action: 'chat', reply: cleanText(rawText, 2400) || 'The AI returned an empty response.', suggestions: [] };
	}
	parsed = resolveCompanyLogoPlaceholdersDeep(parsed);
	var action = String(parsed.action || '').toLowerCase();
	if (action === 'clarify') {
		return {
			action: 'clarify',
			reply: cleanText(parsed.question || parsed.reply || 'Could you share a little more detail about the flyer?', 600) || 'Could you share a little more detail about the flyer?',
			suggestions: normalizeSuggestions(parsed.suggestions)
		};
	}
	if (action === 'chat') {
		return {
			action: 'chat',
			reply: cleanMultilineText(parsed.reply || parsed.question || rawText, 3000) || 'OK.',
			suggestions: normalizeSuggestions(parsed.suggestions)
		};
	}
	var imageSelection = resolveAiImageSelections(parsed, options && options.imageCandidates);
	var hasPatchOperationList = Array.isArray(parsed.operations) || Array.isArray(parsed.ops) || !!(parsed.patch && Array.isArray(parsed.patch.operations));
	var hasFullFreeDesignPayload = typeof parsed.freeHtml === 'string' || typeof parsed.freeCss === 'string' || !!parsed.freeDesign;
	var patchRequested = action === 'patch' || action === 'patch-edit' || action === 'patch_edit' || (hasPatchOperationList && !hasFullFreeDesignPayload);
	if (patchRequested) {
		var patchBase = options && options.baseSpec ? options.baseSpec : (typeof DB !== 'undefined' ? DB.flyer : null);
		var patchApplyResult = applyAiPatchToSpec(patchBase, parsed, formatId, scopedEditPlan);
		if (!patchApplyResult || !patchApplyResult.ok) {
			return {
				action: 'patch-error',
				error: (patchApplyResult && patchApplyResult.error) || 'The patch could not be applied.',
				reply: (patchApplyResult && patchApplyResult.error) || 'The patch could not be applied.',
				suggestions: []
			};
		}
		return {
			action: 'build', spec: patchApplyResult.spec, patchApplied: true, patchMeta: patchApplyResult.meta,
			suggestions: patchApplyResult.suggestions, summary: patchApplyResult.summary,
			remember: normalizeRememberedSharedInfo(parsed.remember),
			selectedImageCandidates: imageSelection.selected || [],
			editPlan: patchApplyResult.editPlan,
			itemResult: normalizeAiItemResult(parsed.itemResult),
			itemResults: normalizeAiItemResults(parsed.itemResults || parsed.completedItems),
			completedItemIds: normalizeCompletedItemIds(parsed.completedItemIds || parsed.completedItems)
		};
	}
	if (scopedEditPlan) {
		return {
			action: 'patch-error',
			error: 'Scoped edit requires action "patch" with operations targeting only the approved block IDs; a full flyer rewrite is not allowed.',
			reply: 'Scoped edit requires action "patch" with operations targeting only the approved block IDs; a full flyer rewrite is not allowed.',
			suggestions: []
		};
	}
	var spec = normalizeFlyerSpec(parsed, formatId);
	if (spec) {
		return {
			action: 'build', spec: spec, suggestions: spec.suggestions, summary: spec.summary,
			remember: normalizeRememberedSharedInfo(parsed.remember), selectedImageCandidates: imageSelection.selected || [],
			editPlan: normalizeAiEditPlan(parsed.editPlan || parsed.changes || parsed.changePlan),
			itemResult: normalizeAiItemResult(parsed.itemResult),
			itemResults: normalizeAiItemResults(parsed.itemResults || parsed.completedItems),
			completedItemIds: normalizeCompletedItemIds(parsed.completedItemIds || parsed.completedItems)
		};
	}
	if (parsed.reply || parsed.question) {
		return { action: 'chat', reply: cleanText(parsed.reply || parsed.question, 2400), suggestions: normalizeSuggestions(parsed.suggestions) };
	}
	return { action: 'chat', reply: cleanText(rawText, 2400) || 'I could not turn that into a flyer update - try rephrasing the request.', suggestions: [] };
}

/* ══ Design preservation, edit plans and request TODO verification ══ */
function normalizeAiEditPlan(raw) {
	var list = [];
	if (Array.isArray(raw)) list = raw;
	else if (raw && Array.isArray(raw.changes)) list = raw.changes;
	else if (raw && typeof raw === 'object') list = [raw];
	var typeAliases = {
		color: 'colour', colors: 'colour', 'colour-change': 'colour', 'text-change': 'text',
		'style-change': 'style', 'layout-change': 'layout', 'add-element': 'add', 'new-element': 'add',
		'remove-element': 'remove', 'delete-element': 'remove', 'photo-change': 'image'
	};
	var out = [];
	list.forEach(function (entry, index) {
		if (!entry) return;
		if (typeof entry === 'string') entry = { change: entry };
		if (typeof entry !== 'object') return;
		var change = cleanText(entry.change || entry.text || entry.instruction || entry.summary || entry.description || '', 240);
		var rawType = String(entry.type || entry.kind || '').toLowerCase().trim();
		var type = typeAliases[rawType] || rawType;
		if (['text', 'style', 'layout', 'move', 'resize', 'add', 'remove', 'image', 'logo', 'palette', 'colour', 'format', 'other'].indexOf(type) === -1) type = 'other';
		function validIdList(source) {
			var ids = [];
			(Array.isArray(source) ? source : []).forEach(function (item) {
				var value = cleanText(item, 30);
				if (/^fl-el-\d+$/.test(value) && ids.indexOf(value) === -1) ids.push(value);
			});
			return ids.slice(0, 30);
		}
		var targetIds = validIdList(entry.targetIds || entry.targets || entry.ids || []);
		if (entry.targetId) {
			var singleTarget = cleanText(entry.targetId, 30);
			if (/^fl-el-\d+$/.test(singleTarget) && targetIds.indexOf(singleTarget) === -1) targetIds.unshift(singleTarget);
		}
		validIdList(entry.removedIds || entry.removed || []).forEach(function (removedId) {
			if (targetIds.indexOf(removedId) === -1) targetIds.push(removedId);
		});
		if (!change && !targetIds.length && type === 'other') return;
		out.push({ id: cleanText(entry.id, 30) || ('edit-' + (index + 1)), change: change || ('Change ' + type), type: type, targetIds: targetIds });
	});
	return out.slice(0, 12);
}
function normalizeAiItemResult(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var itemId = cleanText(raw.itemId || raw.id || raw.item || '', 30);
	var status = String(raw.status || '').toLowerCase().trim();
	if (!status) status = raw.done === false ? 'failed' : 'done';
	if (status === 'completed' || status === 'complete' || status === 'success' || status === 'ok') status = 'done';
	if (status === 'partial') status = 'warning';
	if (['done', 'warning', 'failed', 'skipped'].indexOf(status) === -1) status = 'warning';
	return { itemId: /^item-\d+$/.test(itemId) ? itemId : itemId, status: status, evidence: cleanText(raw.evidence || raw.detail || raw.note || raw.message || '', 200) };
}
function normalizeAiItemResults(raw) {
	return (Array.isArray(raw) ? raw : []).map(normalizeAiItemResult).filter(Boolean).slice(0, 12);
}
function normalizeCompletedItemIds(raw) {
	var ids = [];
	(Array.isArray(raw) ? raw : []).forEach(function (item) {
		var id = typeof item === 'string' ? cleanText(item, 30) : cleanText(item && (item.itemId || item.id), 30);
		if (/^item-\d+$/.test(id) && ids.indexOf(id) === -1) ids.push(id);
	});
	return ids;
}
function splitRequestedChangeItems(rawText) {
	var text = cleanMultilineText(rawText, 4000);
	if (!text) return [];
	var actionRoots = 'update|change|add|remove|delete|move|resize|fix|replace|set|make|put|insert|edit|adjust|increase|decrease|shorten|rewrite|enlarge|switch|rename|align|center|centre|hide|show|duplicate|copy|turn|rotate|apply|include|place|append|drop|refit|use';
	var splitConnector = new RegExp('\\s*(?:,|\\band then\\b|\\bthen\\b|\\band also\\b|\\balso\\b|\\band\\b|&)\\s+(?=(?:please\\s+)?(?:also\\s+)?(?:' + actionRoots + ')\\b)', 'gi');
	var rawSegments = text.replace(/\r\n?/g, '\n').split(/\n+|\s*;\s*/);
	var fragments = [];
	rawSegments.forEach(function (rawSegment) {
		var segment = String(rawSegment || '').replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim();
		if (!segment) return;
		segment.split(splitConnector).forEach(function (piece) {
			var cleanedPiece = String(piece || '').replace(/^[\s,;:&+-]+/, '').replace(/[\s,;:.&]+$/, '').trim();
			if (cleanedPiece) fragments.push(cleanedPiece);
		});
	});
	var seen = {};
	var items = [];
	fragments.forEach(function (fragment) {
		var cleaned = cleanText(fragment, 220);
		if (!cleaned) return;
		var key = cleaned.toLowerCase();
		if (seen[key]) return;
		seen[key] = true;
		items.push({ id: 'item-' + (items.length + 1), text: cleaned, label: truncate(cleaned, 64), status: 'pending', detail: '' });
	});
	return items.slice(0, 8);
}
function freeDesignBaselineElementLines(spec) {
	if (!spec || !spec.freeDesign || !spec.freeDesign.html) return '';
	var root = document.createElement('div');
	root.innerHTML = sanitizeFreeHtml(spec.freeDesign.html);
	ensureFreeElementIds(root);
	var nodes = Array.prototype.slice.call(root.querySelectorAll('[data-fl-element-id]')).slice(0, 60);
	return nodes.map(function (node) {
		var elementId = freeElementIdOf(node);
		var tag = String(node.tagName || 'div').toLowerCase();
		var classes = String(node.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(function (className) { return '.' + className; }).join('');
		var excerpt = cleanText(node.getAttribute('alt') || node.getAttribute('aria-label') || node.textContent || '', 44);
		return '- ' + elementId + ' | ' + tag + classes + (excerpt ? ' | "' + excerpt + '"' : '');
	}).join('\n');
}
function designStateFingerprint(spec) {
	if (!spec) return '';
	try {
		var copy = JSON.parse(JSON.stringify(spec));
		delete copy.summary;
		delete copy.suggestions;
		delete copy.staticLayout;
		return JSON.stringify(copy);
	} catch (e) { return ''; }
}
function visibleFlyerTextForVerification(spec) {
	if (!spec) return '';
	var parts = [spec.headline, spec.kicker, spec.badge, spec.subheadline, spec.footer];
	(spec.points || []).forEach(function (point) { parts.push(point); });
	(spec.facts || []).forEach(function (fact) { parts.push((fact && fact.label) || ''); parts.push((fact && fact.value) || ''); });
	(spec.contact || []).forEach(function (row) { parts.push((row && row.label) || ''); parts.push((row && row.value) || ''); });
	if (spec.freeDesign && spec.freeDesign.html) {
		try {
			var detached = document.createElement('div');
			detached.innerHTML = sanitizeFreeHtml(spec.freeDesign.html);
			parts.push(detached.textContent || '');
		} catch (e) {}
	}
	return cleanText(parts.filter(Boolean).join(' '), 6000);
}
function requestItemWasVerified(item, beforeSpec, afterSpec, aiResult) {
	if (!item || !afterSpec) return false;
	if (!beforeSpec) return true;
	var beforeFingerprint = designStateFingerprint(beforeSpec);
	var afterFingerprint = designStateFingerprint(afterSpec);
	if (beforeFingerprint === afterFingerprint) return false;
	var itemResult = aiResult && aiResult.itemResult ? aiResult.itemResult : null;
	if (itemResult && (itemResult.status === 'failed' || itemResult.status === 'skipped' || itemResult.status === 'warning')) return false;
	var textLower = String(item.text || '').toLowerCase();
	if (/\blogo\b/.test(textLower)) {
		var beforeLogoImages = freeDesignLogoImages(beforeSpec);
		var afterLogoImages = freeDesignLogoImages(afterSpec);
		if (/\b(remove|delete|hide)\b/.test(textLower)) return afterLogoImages.length === 0 || afterLogoImages.every(function (logoItem) { return logoItem.hidden; });
		return afterLogoImages.length > 0 && JSON.stringify(beforeLogoImages) !== JSON.stringify(afterLogoImages);
	}
	if (/\b(photo|image|picture|photograph)\b/.test(textLower)) {
		var beforeImage = beforeSpec.image ? JSON.stringify(beforeSpec.image) : '';
		var afterImage = afterSpec.image ? JSON.stringify(afterSpec.image) : '';
		var beforeImageCount = ((beforeSpec.freeDesign && beforeSpec.freeDesign.html) || '').match(/<img\b/gi);
		var afterImageCount = ((afterSpec.freeDesign && afterSpec.freeDesign.html) || '').match(/<img\b/gi);
		var beforeHtml = (beforeSpec.freeDesign && beforeSpec.freeDesign.html) || '';
		var afterHtml = (afterSpec.freeDesign && afterSpec.freeDesign.html) || '';
		var beforeCss = (beforeSpec.freeDesign && beforeSpec.freeDesign.css) || '';
		var afterCss = (afterSpec.freeDesign && afterSpec.freeDesign.css) || '';
		return beforeImage !== afterImage || (beforeImageCount || []).length !== (afterImageCount || []).length || beforeHtml !== afterHtml || beforeCss !== afterCss;
	}
	if (/\b(colour|color|palette|theme|background|style|layout|move|resize|bigger|smaller|larger|align|position|rotate|band|shape|border|shadow|font|spacing|round|effect|decor|design)\b/.test(textLower)) {
		var beforeStyle = JSON.stringify({ palette: beforeSpec.palette, accent: beforeSpec.accent, overrides: beforeSpec.freeOverrides, html: beforeSpec.freeDesign.html, css: beforeSpec.freeDesign.css });
		var afterStyle = JSON.stringify({ palette: afterSpec.palette, accent: afterSpec.accent, overrides: afterSpec.freeOverrides, html: afterSpec.freeDesign.html, css: afterSpec.freeDesign.css });
		return beforeStyle !== afterStyle;
	}
	if (/\b(date|time|when|day|schedule|price|cost|fee|headline|title|text|label|name|phone|email|contact|venue|where|address|location|facts?|subheadline|subtitle|footer|caption|hashtag|words?)\b/.test(textLower)) {
		var beforeContent = JSON.stringify({
			headline: beforeSpec.headline, kicker: beforeSpec.kicker, badge: beforeSpec.badge, subheadline: beforeSpec.subheadline,
			points: beforeSpec.points, facts: beforeSpec.facts, offer: beforeSpec.offer, cta: beforeSpec.cta,
			links: beforeSpec.links, contact: beforeSpec.contact, footer: beforeSpec.footer,
			caption: beforeSpec.caption, hashtags: beforeSpec.hashtags, html: beforeSpec.freeDesign.html
		});
		var afterContent = JSON.stringify({
			headline: afterSpec.headline, kicker: afterSpec.kicker, badge: afterSpec.badge, subheadline: afterSpec.subheadline,
			points: afterSpec.points, facts: afterSpec.facts, offer: afterSpec.offer, cta: afterSpec.cta,
			links: afterSpec.links, contact: afterSpec.contact, footer: afterSpec.footer,
			caption: afterSpec.caption, hashtags: afterSpec.hashtags, html: afterSpec.freeDesign.html
		});
		return beforeContent !== afterContent;
	}
	return beforeFingerprint !== afterFingerprint;
}
function pendingRequestItemIssues(plan) {
	if (!plan || !Array.isArray(plan.requestItems)) return [];
	return plan.requestItems.filter(function (item) { return item && item.status !== 'done'; }).map(function (item) {
		return 'Requested change not completed: "' + truncate(item.text || item.label || item.id, 80) + '"' + (item.detail ? ' (' + truncate(item.detail, 90) + ')' : '') + ' - apply this specific change and keep every other part of the design unchanged.';
	});
}
function markRequestItemsVerifiedAfterFix(plan, beforeSpec, afterSpec, aiResult) {
	if (!plan || !Array.isArray(plan.requestItems)) return 0;
	var pendingItems = plan.requestItems.filter(function (item) { return item && item.status !== 'done'; });
	if (!pendingItems.length) return 0;
	var resultsById = {};
	if (aiResult && aiResult.itemResult && aiResult.itemResult.itemId) resultsById[aiResult.itemResult.itemId] = aiResult.itemResult;
	((aiResult && aiResult.itemResults) || []).forEach(function (result) { if (result && result.itemId) resultsById[result.itemId] = result; });
	var completedIds = (aiResult && aiResult.completedItemIds) || [];
	var resolvedCount = 0;
	pendingItems.forEach(function (item) {
		var resultItem = resultsById[item.id];
		if (!resultItem && completedIds.indexOf(item.id) > -1) resultItem = { itemId: item.id, status: 'done', evidence: 'Completed in the verification fix.' };
		if (!resultItem && pendingItems.length === 1 && aiResult && Array.isArray(aiResult.itemResults) && aiResult.itemResults.length === 1 && !aiResult.itemResults[0].itemId) resultItem = aiResult.itemResults[0];
		if (!resultItem && pendingItems.length === 1 && requestItemWasVerified(item, beforeSpec, afterSpec, aiResult)) resultItem = { itemId: item.id, status: 'done', evidence: 'Completed in the verification fix.' };
		if (resultItem && resultItem.status === 'done' && requestItemWasVerified(item, beforeSpec, afterSpec, { itemResult: resultItem })) {
			item.status = 'done';
			item.detail = cleanText(resultItem.evidence || 'Completed in the verification fix.', 130);
			resolvedCount += 1;
		}
	});
	return resolvedCount;
}

function isGlobalFlyerDesignRequest(userText, editPlan) {
	var textValue = cleanText(userText, 2000).toLowerCase();
	if (!textValue) return true;
	if (/\b(redesign|recompose|rework|overhaul)\s+(the\s+|this\s+|a\s+)?(whole\s+|entire\s+)?(flyer|design|layout|document)\b/.test(textValue)) return true;
	if (/\b(new|different|another|fresh|complete)\s+(flyer\s+)?(design|layout|look|style|theme)\b/.test(textValue)) return true;
	if (/\b(change|make)\s+(the\s+)?(whole\s+|entire\s+)?(design|layout|style|theme)\b/.test(textValue)) return true;
	if (/\b(from scratch|restyle|retheme|refit|bento|template style|reference template|new flyer|fresh flyer)\b/.test(textValue)) return true;
	if (/\b(create|build|make)\s+(a\s+|an\s+|the\s+|new\s+)?(?:\w+\s+){0,3}flyer\b/.test(textValue)) return true;
	if (/\b(make it look|more premium|more modern|more professional|more elegant|more dramatic|more luxurious)\b/.test(textValue)) return true;
	if (Array.isArray(editPlan) && editPlan.some(function (entry) { return entry && entry.type === 'layout' && /redesign|recompose|new layout|bento|whole|entire|all/.test(String(entry.change || '').toLowerCase()); })) return true;
	return false;
}
function extractExplicitElementIds(rawText) {
	var ids = [];
	(String(rawText || '').match(/\bfl-el-\d+\b/gi) || []).forEach(function (token) {
		var normalizedId = token.toLowerCase();
		if (ids.indexOf(normalizedId) === -1) ids.push(normalizedId);
	});
	return ids;
}
function requestMentionsWholeFlyerChange(rawText) {
	var textValue = cleanText(rawText, 4000).toLowerCase();
	if (!textValue) return false;
	if (/\b(whole|entire|full|complete)\s+(flyer|design|layout|document|page)\b/.test(textValue)) return true;
	if (/\b(from scratch|new flyer|fresh flyer|complete redesign|full redesign)\b/.test(textValue)) return true;
	return false;
}
function freeElementScopeSnapshot(node) {
	var elementId = freeElementIdOf(node);
	var tagName = String(node.tagName || 'div').toLowerCase();
	var classNames = String(node.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean);
	var className = tagName + classNames.slice(0, 2).map(function (classNameItem) { return '.' + classNameItem; }).join('');
	var textValue = cleanText(node.textContent || '', 140);
	var altText = cleanText(node.getAttribute('alt') || node.getAttribute('aria-label') || '', 100);
	var descendantIds = [];
	Array.prototype.forEach.call(node.querySelectorAll('[data-fl-element-id]'), function (descendantNode) {
		var descendantId = freeElementIdOf(descendantNode);
		if (descendantId && descendantId !== elementId && descendantIds.indexOf(descendantId) === -1) descendantIds.push(descendantId);
	});
	return {
		elementId: elementId,
		tag: tagName,
		className: className || tagName,
		currentText: textValue || altText || '(empty)',
		currentHtml: cleanText(node.outerHTML || '', 280),
		childIds: descendantIds.slice(0, 24)
	};
}
function buildExplicitEditScope(rawText, spec) {
	spec = spec || (typeof DB !== 'undefined' ? DB.flyer : null);
	if (!spec || !spec.freeDesign || !spec.freeDesign.html) return null;
	var mentionedIds = extractExplicitElementIds(rawText);
	if (!mentionedIds.length) return null;
	var cleanHtml = sanitizeFreeHtml(spec.freeDesign.html);
	if (!cleanHtml) return null;
	var root = document.createElement('div');
	root.innerHTML = cleanHtml;
	ensureFreeElementIds(root);
	var allIds = [];
	Array.prototype.forEach.call(root.querySelectorAll('[data-fl-element-id]'), function (node) {
		var nodeId = freeElementIdOf(node);
		if (nodeId && allIds.indexOf(nodeId) === -1) allIds.push(nodeId);
	});
	var snapshotsById = {};
	var targetSnapshots = [];
	function registerSnapshot(node) {
		var snapshot = freeElementScopeSnapshot(node);
		if (snapshot.elementId && !snapshotsById[snapshot.elementId]) snapshotsById[snapshot.elementId] = snapshot;
		return snapshot;
	}
	mentionedIds.forEach(function (elementId) {
		var targetNode = root.querySelector('[data-fl-element-id="' + elementId + '"]');
		if (!targetNode) return;
		if (!targetSnapshots.some(function (snapshot) { return snapshot.elementId === elementId; })) targetSnapshots.push(registerSnapshot(targetNode));
		Array.prototype.forEach.call(targetNode.querySelectorAll('[data-fl-element-id]'), function (descendantNode) { registerSnapshot(descendantNode); });
	});
	if (!targetSnapshots.length) return null;
	var allowedIds = Object.keys(snapshotsById);
	return {
		mentionedIds: targetSnapshots.map(function (snapshot) { return snapshot.elementId; }),
		targets: targetSnapshots,
		snapshotsById: snapshotsById,
		allowedIds: allowedIds,
		allIds: allIds,
		protectedCount: allIds.filter(function (id) { return allowedIds.indexOf(id) === -1; }).length
	};
}
function isScopedTargetEditRequest(rawText) {
	if (!DB || !DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return false;
	if (requestMentionsWholeFlyerChange(rawText)) return false;
	return !!buildExplicitEditScope(rawText, DB.flyer);
}
function buildScopedEditPlanPrompt(rawText, explicitScope) {
	var format = formatById(DB.format);
	var lines = [];
	lines.push('=== SCOPED EDIT SCOPE ANALYSIS - PLAN ONLY, DO NOT CHANGE ANY DESIGN ===');
	lines.push('You are preparing a scope review before editing an existing HTML/CSS flyer. The user named specific block IDs and wants a limited edit. Do not redesign the flyer and do not return freeHtml or freeCss.');
	lines.push('TARGET FORMAT: ' + format.name + ' (' + format.w + ' x ' + format.h + ')');
	lines.push('');
	lines.push('ALLOWED TARGET IDS (ONLY these IDs or their descendants may be edited):');
	explicitScope.targets.forEach(function (target) {
		lines.push('- ' + target.elementId + ' | ' + target.className + ' | current: "' + target.currentText + '"' + (target.childIds.length ? ' | descendants: ' + target.childIds.join(', ') : ''));
	});
	lines.push('');
	lines.push('PROTECTED BLOCKS (must not be touched):');
	var protectedIds = explicitScope.allIds.filter(function (id) { return explicitScope.allowedIds.indexOf(id) === -1; });
	lines.push(protectedIds.length ? protectedIds.slice(0, 80).join(', ') : '(none)');
	lines.push('');
	lines.push('CURRENT TARGET BLOCK HTML:');
	explicitScope.targets.forEach(function (target) { lines.push('- ' + target.elementId + ': ' + target.currentHtml); });
	lines.push('');
	lines.push('CURRENT FLYER (JSON):');
	lines.push(JSON.stringify(compactFlyerForAi(DB.flyer)));
	lines.push('');
	lines.push('=== SCOPE PLAN RESPONSE CONTRACT ===');
	lines.push('Return ONLY one JSON object with this shape:');
	lines.push('{"action":"scope-plan","summary":"one short sentence describing the planned limited edit","generalDesignNeeded":false,"targets":[{"elementId":"fl-el-5","changeType":"text|style|size|position|image|link|attribute|move|remove|other","current":"current short content","expectedOutcome":"concrete expected result in the user language","snippet":"optional short planned value or code for this block only"}]}');
	lines.push('Rules:');
	lines.push('- Choose target items ONLY from ALLOWED TARGET IDS or their descendants. Never include a protected ID.');
	lines.push('- Include only blocks that will actually change; omitted allowed blocks stay untouched.');
	lines.push('- current must be the short current content of that block; expectedOutcome must describe exactly what it will become after the edit and include any exact text or value the user supplied.');
	lines.push('- snippet is optional and contains only the planned text/value/code for that single block, not whole-flyer HTML.');
	lines.push('- If the request cannot be done without changing outside blocks or doing a general redesign, set generalDesignNeeded true and explain briefly in summary, but still list only allowed targets.');
	lines.push('');
	lines.push('=== USER REQUEST ===');
	lines.push(rawText);
	lines.push('');
	lines.push('Return ONLY the single JSON object described above - no markdown, no code fences, no text before or after it.');
	return lines.join('\n');
}
function parseScopedEditPlanResponse(rawText, explicitScope, rawRequest, displayText, baselineSpec) {
	var parsed = parseAiJson(rawText);
	var itemList = [];
	if (parsed && Array.isArray(parsed.targets)) itemList = parsed.targets;
	else if (parsed && Array.isArray(parsed.items)) itemList = parsed.items;
	else if (parsed && Array.isArray(parsed.blocks)) itemList = parsed.blocks;
	var accepted = [];
	var ignoredOutsideIds = [];
	itemList.forEach(function (item) {
		if (!item || typeof item !== 'object') return;
		var elementId = String(item.elementId || item.targetId || item.id || '').trim().toLowerCase();
		if (!/^fl-el-\d+$/.test(elementId)) return;
		if (explicitScope.allowedIds.indexOf(elementId) === -1) {
			if (ignoredOutsideIds.indexOf(elementId) === -1) ignoredOutsideIds.push(elementId);
			return;
		}
		if (accepted.some(function (entry) { return entry.elementId === elementId; })) return;
		var snapshot = explicitScope.snapshotsById[elementId];
		if (!snapshot) return;
		var changeType = String(item.changeType || item.type || 'other').toLowerCase();
		if (['text', 'style', 'size', 'position', 'image', 'link', 'attribute', 'move', 'remove', 'other'].indexOf(changeType) === -1) changeType = 'other';
		accepted.push({
			elementId: elementId,
			tag: snapshot.tag,
			className: snapshot.className,
			currentText: cleanText(item.current || snapshot.currentText, 160) || snapshot.currentText,
			currentHtml: snapshot.currentHtml,
			childIds: snapshot.childIds,
			changeType: changeType,
			expectedOutcome: cleanText(item.expectedOutcome || item.outcome || item.description || '', 220) || cleanText(rawRequest, 180),
			snippet: cleanText(item.snippet || item.plannedValue || item.code || '', 240)
		});
	});
	if (!accepted.length) {
		explicitScope.targets.forEach(function (snapshot) {
			accepted.push({
				elementId: snapshot.elementId,
				tag: snapshot.tag,
				className: snapshot.className,
				currentText: snapshot.currentText,
				currentHtml: snapshot.currentHtml,
				childIds: snapshot.childIds,
				changeType: 'other',
				expectedOutcome: cleanText(rawRequest, 180),
				snippet: ''
			});
		});
	}
	var plannedIds = accepted.map(function (target) { return target.elementId; });
	var mentionedUnplannedIds = explicitScope.targets.filter(function (rootSnapshot) {
		if (plannedIds.indexOf(rootSnapshot.elementId) > -1) return false;
		return !rootSnapshot.childIds.some(function (childId) { return plannedIds.indexOf(childId) > -1; });
	}).map(function (rootSnapshot) { return rootSnapshot.elementId; });
	return {
		id: uid('scope'),
		createdAt: nowIso(),
		status: 'pending',
		rawText: String(rawRequest || ''),
		displayText: displayText || cleanText(rawRequest, 500),
		baselineFingerprint: designStateFingerprint(baselineSpec || (typeof DB !== 'undefined' ? DB.flyer : null)),
		summary: cleanText(parsed && parsed.summary, 240) || ('Planned change for ' + accepted.length + ' approved block' + (accepted.length === 1 ? '' : 's') + '.'),
		targets: accepted,
		plannedIds: plannedIds,
		mentionedIds: explicitScope.mentionedIds.slice(),
		mentionedUnplannedIds: mentionedUnplannedIds,
		targetIds: explicitScope.mentionedIds.slice(),
		allowedIds: explicitScope.allowedIds.slice(),
		protectedCount: explicitScope.protectedCount,
		ignoredOutsideIds: ignoredOutsideIds,
		generalDesignNeeded: !!(parsed && parsed.generalDesignNeeded === true),
		analysisFallback: !parsed
	};
}
function scopedEditPlanPromptLines(scopePlan) {
	var lines = [];
	var targets = Array.isArray(scopePlan.targets) ? scopePlan.targets : [];
	lines.push('Approved scope: ' + targets.length + ' target block' + (targets.length === 1 ? '' : 's') + '. Only these IDs and their descendants may change; every other ID is protected.');
	lines.push('Allowed target IDs: ' + (scopePlan.allowedIds || []).join(', '));
	targets.forEach(function (target) {
		lines.push('- Target ' + target.elementId + ' (' + target.className + ', ' + target.changeType + ') | current: "' + target.currentText + '" | expected outcome: ' + target.expectedOutcome + (target.snippet ? ' | planned value or code: ' + target.snippet : ''));
		if (target.childIds && target.childIds.length) lines.push('  allowed descendants for ' + target.elementId + ': ' + target.childIds.join(', '));
	});
	lines.push('Protected blocks: ' + (scopePlan.protectedCount || 0) + ' other block(s) not listed above must keep their exact HTML, IDs, classes, text, styles and overrides.');
	return lines;
}
function scopedEditPlanHardRules() {
	return [
		'- Return action "patch" with an operations array only. Never return freeHtml, freeCss or freeDesign; the tool patches only the approved block IDs.',
		'- Return separate operation(s) for each target block; put the code or value for that block in its own operation. Do not rewrite a whole parent or unrelated sibling.',
		'- Every targetId must be in the allowed target IDs list above (or a listed descendant). Never touch protected IDs.',
		'- Do not use setField, palette, accent, image, imageCredits or parsed.fields; top-level content fields and palette stay unchanged.',
		'- Do not use setCssRule or removeCssRule with global, root or universal selectors or selectors that match any protected block; use setOverride or a target-ID selector inside the allowed scope.',
		'- insertElement is allowed only with insideId pointing inside an allowed target block; do not insert afterId or beforeId outside the scope. removeElement only for allowed target IDs.',
		'- For setHtml, keep only descendant IDs inside the allowed scope and never include foreign data-fl-element-id values; new nodes receive fresh IDs automatically.',
		'- If the request cannot be fulfilled without touching a protected block, return action "clarify" with a short question instead of an illegal patch.'
	];
}
function scopedEditVerificationIssues(scopePlan, beforeSpec, afterSpec, patchChangedIds) {
	var issues = [];
	if (!scopePlan || !beforeSpec || !afterSpec) return issues;
	var beforeHtml = beforeSpec.freeDesign && beforeSpec.freeDesign.html ? sanitizeFreeHtml(beforeSpec.freeDesign.html) : '';
	var afterHtml = afterSpec.freeDesign && afterSpec.freeDesign.html ? sanitizeFreeHtml(afterSpec.freeDesign.html) : '';
	if (!beforeHtml || !afterHtml) return issues;
	var beforeRoot = document.createElement('div');
	beforeRoot.innerHTML = beforeHtml;
	ensureFreeElementIds(beforeRoot);
	var afterRoot = document.createElement('div');
	afterRoot.innerHTML = afterHtml;
	ensureFreeElementIds(afterRoot);
	var allowedIds = {};
	function addAllowedFromNode(node) {
		var nodeId = freeElementIdOf(node);
		if (nodeId) allowedIds[nodeId] = true;
		Array.prototype.forEach.call(node.querySelectorAll('[data-fl-element-id]'), function (childNode) {
			var childId = freeElementIdOf(childNode);
			if (childId) allowedIds[childId] = true;
		});
	}
	(scopePlan.targetIds || []).forEach(function (targetId) {
		var targetNode = beforeRoot.querySelector('[data-fl-element-id="' + targetId + '"]');
		if (targetNode) addAllowedFromNode(targetNode);
	});
	(scopePlan.allowedIds || []).forEach(function (allowedId) {
		if (/^fl-el-\d+$/.test(allowedId) && beforeRoot.querySelector('[data-fl-element-id="' + allowedId + '"]')) allowedIds[allowedId] = true;
	});
	var protectedChangedIds = [];
	Array.prototype.forEach.call(beforeRoot.querySelectorAll('[data-fl-element-id]'), function (beforeNode) {
		var beforeId = freeElementIdOf(beforeNode);
		if (!beforeId || allowedIds[beforeId]) return;
		var afterNode = afterRoot.querySelector('[data-fl-element-id="' + beforeId + '"]');
		if (!afterNode || scopedProtectedSignatureHtml(afterNode, allowedIds) !== scopedProtectedSignatureHtml(beforeNode, allowedIds)) protectedChangedIds.push(beforeId);
	});
	if (protectedChangedIds.length) issues.push('Protected block(s) changed outside the approved scope: ' + protectedChangedIds.slice(0, 4).join(', ') + '.');
	var afterOverrides = afterSpec.freeOverrides || {};
	var beforeOverrides = beforeSpec.freeOverrides || {};
	var changedIdList = Array.isArray(patchChangedIds) ? patchChangedIds : [];
	(scopePlan.targets || []).forEach(function (target) {
		var targetId = target.elementId;
		if (!targetId) return;
		var beforeNode = beforeRoot.querySelector('[data-fl-element-id="' + targetId + '"]');
		var afterNode = afterRoot.querySelector('[data-fl-element-id="' + targetId + '"]');
		var htmlChanged = !!(beforeNode && afterNode && beforeNode.outerHTML !== afterNode.outerHTML);
		var overrideChanged = JSON.stringify(beforeOverrides[targetId] || null) !== JSON.stringify(afterOverrides[targetId] || null);
		var patchTouchedTarget = changedIdList.indexOf(targetId) > -1 || changedIdList.some(function (changedId) {
			if (!beforeNode) return false;
			var changedBefore = beforeRoot.querySelector('[data-fl-element-id="' + changedId + '"]');
			return !!(changedBefore && beforeNode.contains(changedBefore));
		});
		if (!htmlChanged && !overrideChanged && !patchTouchedTarget) issues.push('Scope target ' + targetId + ' was not changed as planned: ' + truncate(target.expectedOutcome || '', 70));
	});
	return issues;
}
function scopedEditScopeStillValid(scopePlan) {
	if (!scopePlan || !DB || !DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return false;
	if (scopePlan.baselineFingerprint && designStateFingerprint(DB.flyer) !== scopePlan.baselineFingerprint) return false;
	var root = document.createElement('div');
	root.innerHTML = sanitizeFreeHtml(DB.flyer.freeDesign.html);
	ensureFreeElementIds(root);
	var targetIds = Array.isArray(scopePlan.targetIds) && scopePlan.targetIds.length ? scopePlan.targetIds : (scopePlan.targets || []).map(function (target) { return target.elementId; });
	for (var i = 0; i < targetIds.length; i++) {
		if (!root.querySelector('[data-fl-element-id="' + targetIds[i] + '"]')) return false;
	}
	return targetIds.length > 0;
}
function findScopeReviewPlan(scopeId) {
	var wantedId = String(scopeId || '');
	if (!wantedId) return null;
	for (var i = CHAT.messages.length - 1; i >= 0; i--) {
		var message = CHAT.messages[i];
		if (message && message.kind === 'scope-review' && message.meta && message.meta.scopePlan && message.meta.scopePlan.id === wantedId) return message.meta.scopePlan;
	}
	return null;
}
function appendScopeReviewMessage(scopePlan) {
	var message = {
		role: 'ai',
		text: 'Scope review: ' + (scopePlan.summary || 'Review the approved target blocks before applying changes.'),
		time: nowIso(),
		userId: 'ai',
		userName: 'FlyerDirector',
		kind: 'scope-review',
		suggestions: [],
		meta: { scopePlan: scopePlan }
	};
	CHAT.messages.push(message);
	return message;
}
function scopeReviewMessageHtml(scopePlan) {
	if (!scopePlan) return '';
	var status = scopePlan.status || 'pending';
	var targets = Array.isArray(scopePlan.targets) ? scopePlan.targets : [];
	var statusText = status === 'confirmed' ? 'Confirmed - applying only these blocks' : (status === 'cancelled' ? 'Cancelled - no changes applied' : (status === 'expired' ? 'Expired - send the request again' : 'No changes applied yet'));
	var html = '<div class="fl-msg fl-msg-ai fl-scope-review" data-scope-review-id="' + escAttr(scopePlan.id || '') + '" data-scope-status="' + escAttr(status) + '">';
	html += '<div class="fl-scope-head"><span class="fl-scope-badge">Scope review</span><span class="fl-scope-status">' + esc(statusText) + '</span></div>';
	html += '<div class="fl-scope-summary">' + esc(scopePlan.summary || 'Review the approved target blocks before applying changes.') + '</div>';
	html += '<div class="fl-scope-list">';
	targets.forEach(function (target) {
		var changeType = target.changeType || 'other';
		html += '<div class="fl-scope-target" data-scope-target-id="' + escAttr(target.elementId || '') + '">';
		html += '<div class="fl-scope-target-head"><code class="fl-scope-target-id">' + esc(target.elementId || '') + '</code><span class="fl-scope-target-tag">' + esc(target.className || target.tag || '') + '</span><span class="fl-scope-target-type">' + esc(changeType) + '</span></div>';
		html += '<div class="fl-scope-row"><span class="fl-scope-label">Now</span><span class="fl-scope-text">' + esc(target.currentText || '(empty)') + '</span></div>';
		html += '<div class="fl-scope-row is-expected"><span class="fl-scope-label">Expected</span><span class="fl-scope-text">' + esc(target.expectedOutcome || '') + '</span></div>';
		if (target.snippet) html += '<div class="fl-scope-row"><span class="fl-scope-label">Code</span><pre class="fl-scope-snippet">' + esc(target.snippet) + '</pre></div>';
		if (target.childIds && target.childIds.length) html += '<div class="fl-scope-desc">Includes child blocks: ' + esc(target.childIds.join(', ')) + '</div>';
		html += '</div>';
	});
	html += '</div>';
	html += '<div class="fl-scope-note">Only the blocks listed above can change. ' + (Number(scopePlan.protectedCount) || 0) + ' other block' + ((Number(scopePlan.protectedCount) || 0) === 1 ? '' : 's') + ' and top-level settings stay locked.</div>';
	if (scopePlan.generalDesignNeeded) html += '<div class="fl-scope-warning">The AI noted this request may want a broader change. Confirm only if the listed blocks are enough.</div>';
	if (scopePlan.ignoredOutsideIds && scopePlan.ignoredOutsideIds.length) html += '<div class="fl-scope-note">Ignored out-of-scope IDs proposed by the AI: ' + esc(scopePlan.ignoredOutsideIds.join(', ')) + '.</div>';
	if (scopePlan.mentionedUnplannedIds && scopePlan.mentionedUnplannedIds.length) html += '<div class="fl-scope-note">Mentioned but not planned to change: ' + esc(scopePlan.mentionedUnplannedIds.join(', ')) + '.</div>';
	if (status === 'pending') {
		html += '<div class="fl-scope-actions"><button type="button" class="fl-btn fl-btn-primary fl-btn-sm" data-chat-act="confirm-scope-edit" data-scope-id="' + escAttr(scopePlan.id || '') + '">Apply only these blocks</button><button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-chat-act="cancel-scope-edit" data-scope-id="' + escAttr(scopePlan.id || '') + '">Cancel</button></div>';
		html += '<div class="fl-scope-foot">AI will return separate code for each listed block; the tool patches only those target IDs.</div>';
	}
	html += '</div>';
	return html;
}

function deriveRequestTargetFreeElementIds(requestText, baselineRoot) {
	var ids = [];
	if (!baselineRoot) return ids;
	function allowId(id) { if (/^fl-el-\d+$/.test(id) && ids.indexOf(id) === -1) ids.push(id); }
	(String(requestText || '').match(/fl-el-\d+/g) || []).forEach(allowId);
	var textValue = cleanText(requestText, 4000).toLowerCase();
	if (!textValue) return ids;
	var stopWords = {
		update: 1, change: 1, add: 1, remove: 1, delete: 1, move: 1, resize: 1, fix: 1, replace: 1, set: 1, make: 1, put: 1, insert: 1, edit: 1, adjust: 1,
		increase: 1, decrease: 1, shorten: 1, rewrite: 1, enlarge: 1, switch: 1, rename: 1, align: 1, center: 1, centre: 1, hide: 1, show: 1, duplicate: 1,
		copy: 1, turn: 1, rotate: 1, apply: 1, use: 1, please: 1, also: 1, and: 1, the: 1, this: 1, that: 1, with: 1, from: 1, into: 1, onto: 1, for: 1,
		its: 1, our: 1, your: 1, new: 1, old: 1, text: 1, one: 1, all: 1, it: 1, to: 1, a: 1, an: 1, in: 1, on: 1, of: 1, by: 1
	};
	var tokens = [];
	var quotePattern = /"([^"]{2,60})"|'([^']{2,60})'|“([^”]{2,60})”/g;
	var quoteMatch;
	while ((quoteMatch = quotePattern.exec(requestText || '')) !== null) {
		var quoted = cleanText(quoteMatch[1] || quoteMatch[2] || quoteMatch[3] || '', 60).toLowerCase();
		if (quoted && tokens.indexOf(quoted) === -1) tokens.push(quoted);
	}
	(textValue.match(/[a-z0-9][a-z0-9-]{1,}/g) || []).forEach(function (token) {
		if (stopWords[token] || token.length < 2) return;
		if (tokens.indexOf(token) === -1) tokens.push(token);
	});
	var synonymGroups = [
		['date', 'time', 'when', 'day', 'datetime', 'date-time', 'schedule'],
		['price', 'cost', 'fee', 'offer', 'ticket', 'tickets'],
		['headline', 'title', 'heading'],
		['photo', 'image', 'picture', 'img', 'photograph'],
		['venue', 'where', 'location', 'address', 'place'],
		['contact', 'phone', 'email', 'call', 'website'],
		['footer', 'credit', 'organiser', 'organizer']
	];
	var probeTerms = tokens.slice();
	synonymGroups.forEach(function (group) {
		var hasGroupToken = group.some(function (word) { return tokens.indexOf(word) > -1 || textValue.indexOf(word) > -1; });
		if (hasGroupToken) group.forEach(function (word) { if (probeTerms.indexOf(word) === -1) probeTerms.push(word); });
	});
	if (!probeTerms.length) return ids;
	var matchedNodes = [];
	Array.prototype.forEach.call(baselineRoot.querySelectorAll('[data-fl-element-id]'), function (node) {
		var searchable = [
			String(node.tagName || '').toLowerCase(), String(node.getAttribute('class') || ''), String(node.getAttribute('id') || ''),
			String(node.getAttribute('alt') || ''), String(node.getAttribute('aria-label') || ''), String(node.getAttribute('title') || ''), String(node.textContent || '')
		].join(' ').toLowerCase();
		var matched = probeTerms.some(function (term) { return term && searchable.indexOf(term) > -1; });
		if (matched) matchedNodes.push(node);
	});
	var specificNodes = matchedNodes.filter(function (node) {
		return !matchedNodes.some(function (other) { return other !== node && node.contains(other); });
	});
	(specificNodes.length ? specificNodes : matchedNodes).forEach(function (node) { allowId(freeElementIdOf(node)); });
	return ids;
}
function parseFreeCssRules(css) {
	var rules = [];
	String(css || '').split('\n').forEach(function (line) {
		var trimmed = line.trim();
		if (!trimmed) return;
		var open = trimmed.indexOf('{');
		var close = trimmed.lastIndexOf('}');
		if (open < 1 || close <= open) return;
		var selector = trimmed.slice(0, open).trim();
		var body = trimmed.slice(open + 1, close).trim();
		if (!selector || !body) return;
		rules.push({ selector: selector, body: body, raw: trimmed });
	});
	return rules;
}
function splitCssSelectorList(selectorText) {
	var parts = [];
	var current = '';
	var depth = 0;
	var quote = '';
	for (var i = 0; i < String(selectorText || '').length; i++) {
		var char = String(selectorText).charAt(i);
		if (quote) {
			current += char;
			if (char === quote) quote = '';
			continue;
		}
		if (char === '"' || char === "'") { quote = char; current += char; continue; }
		if (char === '(' || char === '[') depth++;
		else if (char === ')' || char === ']') depth = Math.max(0, depth - 1);
		if (char === ',' && depth === 0) { if (current.trim()) parts.push(current.trim()); current = ''; continue; }
		current += char;
	}
	if (current.trim()) parts.push(current.trim());
	return parts;
}
function normalizedSelectorPartForMatch(part) {
	var value = String(part || '').trim();
	if (!value) return '';
	value = value.replace(/::?(?:before|after|first-line|first-letter|placeholder|selection|marker|backdrop)\b/gi, '');
	value = value.replace(/:(?:hover|focus|focus-visible|focus-within|active|visited|disabled|checked)\b/gi, '');
	value = value.replace(/^\.fl-free-root\s*>\s*/, '');
	value = value.replace(/^\.fl-free-root\s*/, '');
	return value.replace(/\s+/g, ' ').trim();
}
function cssRuleMatchesElements(selectorText, root, baselineIds, allowedIds, allowAddedElements) {
	var matched = [];
	splitCssSelectorList(selectorText).forEach(function (part) {
		var clean = normalizedSelectorPartForMatch(part);
		if (!clean) return;
		if (/^(\*|html|body|:root|\.fl-free-root)$/i.test(clean)) { matched.push({ global: true }); return; }
		var found = [];
		try { found = root.querySelectorAll(clean); } catch (e) {
			try { found = root.matches && root.matches(clean) ? [root] : []; } catch (e2) { found = []; }
		}
		Array.prototype.forEach.call(found, function (node) { matched.push(node); });
	});
	var touchesAllowed = false;
	var allAllowed = matched.length > 0;
	matched.forEach(function (node) {
		if (node && node.global) { allAllowed = false; return; }
		if (node === root) { allAllowed = false; return; }
		var idNode = node.closest ? node.closest('[data-fl-element-id]') : null;
		var id = idNode ? freeElementIdOf(idNode) : '';
		if (!id) { allAllowed = false; return; }
		if (allowedIds[id] || (allowAddedElements && !baselineIds[id])) touchesAllowed = true;
		else allAllowed = false;
	});
	return { hasMatch: matched.length > 0, allAllowed: allAllowed && touchesAllowed, touchesAllowed: touchesAllowed };
}
function mergeFreeCssRulesForEdit(previousCss, candidateCss, allowedIds, baselineIds, baselineRoot, candidateRoot, allowAddedElements) {
	var baselineRules = parseFreeCssRules(previousCss);
	var candidateRules = parseFreeCssRules(candidateCss);
	var baselineSelectors = {};
	var candidateBySelector = {};
	candidateRules.forEach(function (rule) { candidateBySelector[rule.selector] = rule; });
	var result = [];
	var protectedRules = 0;
	baselineRules.forEach(function (rule) {
		baselineSelectors[rule.selector] = true;
		var candidateRule = candidateBySelector[rule.selector];
		if (candidateRule) {
			if (candidateRule.body === rule.body) { result.push(rule); return; }
			var info = cssRuleMatchesElements(rule.selector, candidateRoot, baselineIds, allowedIds, allowAddedElements);
			if (!info.allAllowed) info = cssRuleMatchesElements(rule.selector, baselineRoot, baselineIds, allowedIds, allowAddedElements);
			if (info.allAllowed) { result.push(candidateRule); return; }
			result.push(rule);
			protectedRules += 1;
			return;
		}
		var removedInfo = cssRuleMatchesElements(rule.selector, baselineRoot, baselineIds, allowedIds, allowAddedElements);
		if (!removedInfo.allAllowed) removedInfo = cssRuleMatchesElements(rule.selector, candidateRoot, baselineIds, allowedIds, allowAddedElements);
		if (removedInfo.allAllowed) return;
		result.push(rule);
		protectedRules += 1;
	});
	candidateRules.forEach(function (rule) {
		if (baselineSelectors[rule.selector]) return;
		var info = cssRuleMatchesElements(rule.selector, candidateRoot, baselineIds, allowedIds, allowAddedElements);
		if (info.allAllowed) result.push(rule);
	});
	return { css: result.map(function (rule) { return rule.raw; }).join('\n'), protectedRules: protectedRules };
}
function mergeFreeElementNodeForPreservation(baselineNode, candidateNode, baselineIds, allowedIds, allowAddedElements, stats) {
	var elementId = freeElementIdOf(baselineNode);
	if (elementId && allowedIds[elementId]) return candidateNode ? candidateNode.cloneNode(true) : null;
	if (!candidateNode) return baselineNode.cloneNode(true);
	if (elementId && baselineNode.outerHTML === candidateNode.outerHTML) return baselineNode.cloneNode(true);
	var tagName = String(baselineNode.tagName || '').toLowerCase();
	if (tagName === 'img' || tagName === 'br' || tagName === 'hr') return baselineNode.cloneNode(true);
	var baselineChildren = Array.prototype.slice.call(baselineNode.childNodes || []);
	var hasElementChildren = baselineChildren.some(function (node) { return node.nodeType === 1; });
	var allowedDescendant = false;
	var descNodes = baselineNode.querySelectorAll ? baselineNode.querySelectorAll('[data-fl-element-id]') : [];
	for (var di = 0; di < descNodes.length; di++) {
		if (allowedIds[freeElementIdOf(descNodes[di])]) { allowedDescendant = true; break; }
	}
	var addedDescendant = false;
	if (allowAddedElements && candidateNode.querySelectorAll) {
		var candidateDescNodes = candidateNode.querySelectorAll('[data-fl-element-id]');
		for (var ci = 0; ci < candidateDescNodes.length; ci++) {
			var candidateDescId = freeElementIdOf(candidateDescNodes[ci]);
			if (candidateDescId && !baselineIds[candidateDescId]) { addedDescendant = true; break; }
		}
	}
	if (!allowedDescendant && !addedDescendant) return baselineNode.cloneNode(true);
	if (!hasElementChildren && !addedDescendant) return baselineNode.cloneNode(true);
	var resultNode = baselineNode.cloneNode(false);
	var baselineElementChildren = baselineChildren.filter(function (node) { return node.nodeType === 1; });
	var baselineTextNodes = baselineChildren.filter(function (node) { return node.nodeType === 3; });
	var candidateElementChildren = Array.prototype.slice.call(candidateNode.childNodes || []).filter(function (node) { return node.nodeType === 1; });
	var candidateById = {};
	candidateElementChildren.forEach(function (child) {
		var childId = freeElementIdOf(child);
		if (childId) candidateById[childId] = child;
	});
	var resultById = {};
	var baselineNoIdElements = [];
	baselineElementChildren.forEach(function (child) {
		var childId = freeElementIdOf(child);
		if (!childId) { baselineNoIdElements.push({ node: child, placed: false }); return; }
		var mergedChild = mergeFreeElementNodeForPreservation(child, candidateById[childId] || null, baselineIds, allowedIds, allowAddedElements, stats);
		if (mergedChild) resultById[childId] = mergedChild;
		else resultById[childId] = null;
	});
	var addedById = {};
	candidateElementChildren.forEach(function (child) {
		var childId = freeElementIdOf(child);
		if (!childId || baselineIds[childId]) return;
		if (allowAddedElements) {
			addedById[childId] = child.cloneNode(true);
			stats.addedElements = (stats.addedElements || 0) + 1;
		} else {
			stats.droppedAddedElements = (stats.droppedAddedElements || 0) + 1;
		}
	});
	var placed = {};
	var textIndex = 0;
	Array.prototype.slice.call(candidateNode.childNodes || []).forEach(function (child) {
		if (child.nodeType === 3) {
			if (textIndex < baselineTextNodes.length) {
				resultNode.appendChild(document.createTextNode(baselineTextNodes[textIndex].nodeValue || ''));
				textIndex++;
			}
			return;
		}
		if (child.nodeType !== 1) return;
		var childId = freeElementIdOf(child);
		if (childId && resultById[childId]) {
			if (!placed[childId]) { resultNode.appendChild(resultById[childId]); placed[childId] = true; }
			return;
		}
		if (childId && addedById[childId]) {
			if (!placed[childId]) { resultNode.appendChild(addedById[childId]); placed[childId] = true; }
			return;
		}
		if (!childId) {
			for (var ni = 0; ni < baselineNoIdElements.length; ni++) {
				if (!baselineNoIdElements[ni].placed && String(baselineNoIdElements[ni].node.tagName) === String(child.tagName)) {
					resultNode.appendChild(baselineNoIdElements[ni].node.cloneNode(true));
					baselineNoIdElements[ni].placed = true;
					break;
				}
			}
		}
	});
	while (textIndex < baselineTextNodes.length) {
		resultNode.appendChild(document.createTextNode(baselineTextNodes[textIndex].nodeValue || ''));
		textIndex++;
	}
	baselineElementChildren.forEach(function (child) {
		var childId = freeElementIdOf(child);
		if (childId && resultById[childId] && !placed[childId]) {
			resultNode.appendChild(resultById[childId]);
			placed[childId] = true;
		}
	});
	baselineNoIdElements.forEach(function (entry) {
		if (!entry.placed) resultNode.appendChild(entry.node.cloneNode(true));
	});
	return resultNode;
}
function preserveTopLevelFieldsOnEdit(previousSpec, candidateSpec, userText, editPlan) {
	var textValue = String(userText || '').toLowerCase();
	function cloneField(value) { return JSON.parse(JSON.stringify(value)); }
	var mentionsPhoto = /\b(photo|image|picture|photograph)\b/i.test(textValue);
	var removePhotoRequested = /\b(remove|delete|hide)\b[^.]{0,40}\b(photo|image|picture|photograph)\b/.test(textValue);
	if (removePhotoRequested) {
		/* explicit removal is allowed */
	} else if (mentionsPhoto) {
		if (!candidateSpec.image && previousSpec.image) candidateSpec.image = cloneField(previousSpec.image);
		if (candidateSpec.image && previousSpec.image && candidateSpec.image.url === previousSpec.image.url) {
			if (previousSpec.imageCredits) candidateSpec.imageCredits = cloneField(previousSpec.imageCredits);
		}
	} else if (previousSpec.image) {
		candidateSpec.image = cloneField(previousSpec.image);
		if (previousSpec.imageCredits) candidateSpec.imageCredits = cloneField(previousSpec.imageCredits);
		else delete candidateSpec.imageCredits;
	} else {
		delete candidateSpec.image;
		delete candidateSpec.imageCredits;
	}
	var mentionsColour = /\b(colour|color|palette|theme|accent|tone|mood|warm|cool|dark|light|bright|contrast|gradient)\b/i.test(textValue);
	if (!mentionsColour && previousSpec.palette) {
		candidateSpec.palette = previousSpec.palette;
		if (previousSpec.accent) candidateSpec.accent = previousSpec.accent;
		else delete candidateSpec.accent;
	}
	var mentionsCaption = /\b(caption|post message|hashtags?|social post)\b/i.test(textValue);
	if (!mentionsCaption) {
		if (previousSpec.caption) candidateSpec.caption = previousSpec.caption;
		if (previousSpec.hashtags && previousSpec.hashtags.length) candidateSpec.hashtags = cloneField(previousSpec.hashtags);
	}
	var requestContext = textValue + ' ' + editPlan.map(function (entry) { return String(entry && entry.change || '').toLowerCase(); }).join(' ');
	var protectedCopyFields = [
		{ key: 'headline', pattern: /\b(headline|title|heading)\b/ },
		{ key: 'highlight', pattern: /\b(headline|title|heading|highlight|accent word|emphasi[sz]e)\b/ },
		{ key: 'subheadline', pattern: /\b(subheadline|subtitle|tagline|description|deck)\b/ },
		{ key: 'kicker', pattern: /\b(kicker|eyebrow)\b/ },
		{ key: 'badge', pattern: /\b(badge|sticker|tag|label)\b/ },
		{ key: 'points', pattern: /\b(points?|bullets?|list|features?)\b/ },
		{ key: 'facts', pattern: /\b(facts?|date|time|when|day|schedule|venue|where|location|address|price|cost|fee|ticket)\b/ },
		{ key: 'offer', pattern: /\b(offer|price|cost|fee|discount|deal|promo|ticket)\b/ },
		{ key: 'cta', pattern: /\b(cta|button|register|booking|action|link)\b/ },
		{ key: 'links', pattern: /\b(link|links|website|url)\b/ },
		{ key: 'contact', pattern: /\b(contact|phone|email|call|telephone|tel)\b/ },
		{ key: 'footer', pattern: /\b(footer|bottom line|fine print|organiser|organizer)\b/ }
	];
	protectedCopyFields.forEach(function (rule) {
		if (rule.pattern.test(requestContext)) return;
		var previousValue = previousSpec[rule.key];
		var previousHasValue = previousValue !== undefined && previousValue !== null && !(Array.isArray(previousValue) && !previousValue.length);
		var candidateValue = candidateSpec[rule.key];
		var candidateHasValue = candidateValue !== undefined && candidateValue !== null && !(Array.isArray(candidateValue) && !candidateValue.length);
		if (!previousHasValue && !candidateHasValue) return;
		if (previousHasValue && candidateHasValue && JSON.stringify(previousValue) === JSON.stringify(candidateValue)) return;
		if (previousHasValue) candidateSpec[rule.key] = cloneField(previousValue);
		else delete candidateSpec[rule.key];
	});
}
function preserveExistingDesignOnEdit(previousSpec, candidateSpec, context) {
	context = context || {};
	var userText = String(context.userText || '');
	var editPlan = normalizeAiEditPlan(context.editPlan || []);
	var mode = context.mode || 'edit';
	var stats = {
		applied: false, globalRequest: false, editPlanUsed: editPlan.length > 0,
		restoredElements: 0, droppedAddedElements: 0, addedElements: 0,
		protectedCssRules: 0, allowedElementIds: []
	};
	if (!previousSpec || !previousSpec.freeDesign || !candidateSpec || !candidateSpec.freeDesign) return stats;
	if (isGlobalFlyerDesignRequest(userText, editPlan)) { stats.globalRequest = true; return stats; }
	var hasExplicitTargets = editPlan.some(function (entry) { return entry.targetIds && entry.targetIds.length; });
	if (mode === 'verification-fix' && !hasExplicitTargets) return stats;
	stats.applied = true;
	var baselineRoot = document.createElement('div');
	baselineRoot.className = 'fl-free-root';
	baselineRoot.innerHTML = sanitizeFreeHtml(previousSpec.freeDesign.html || '');
	ensureFreeElementIds(baselineRoot);
	var candidateRoot = document.createElement('div');
	candidateRoot.className = 'fl-free-root';
	candidateRoot.innerHTML = sanitizeFreeHtml(candidateSpec.freeDesign.html || '');
	ensureFreeElementIds(candidateRoot);
	var baselineIds = {};
	Array.prototype.forEach.call(baselineRoot.querySelectorAll('[data-fl-element-id]'), function (node) {
		var id = freeElementIdOf(node);
		if (id) baselineIds[id] = true;
	});
	var allowedIds = {};
	function allowId(id) { if (/^fl-el-\d+$/.test(id)) allowedIds[id] = true; }
	(context.selectedIds || []).forEach(allowId);
	(String(userText).match(/fl-el-\d+/g) || []).forEach(allowId);
	editPlan.forEach(function (entry) {
		(entry.targetIds || []).forEach(allowId);
		if (!entry.targetIds || !entry.targetIds.length) deriveRequestTargetFreeElementIds(entry.change || '', baselineRoot).forEach(allowId);
	});
	if (!editPlan.length) deriveRequestTargetFreeElementIds(userText, baselineRoot).forEach(allowId);
	var allowedIdList = Object.keys(allowedIds).filter(function (id) { return baselineIds[id]; });
	allowedIdList.forEach(function (id) { allowedIds[id] = true; });
	stats.allowedElementIds = allowedIdList.slice();
	var requestHasAdd = /\b(add|insert|include|place|put|append|drop|create|new|duplicate)\b/i.test(userText)
		|| editPlan.some(function (entry) { return entry.type === 'add' || entry.type === 'image' || entry.type === 'logo'; });
	var allowAddedElements = requestHasAdd;

	Array.prototype.forEach.call(baselineRoot.querySelectorAll('[data-fl-element-id]'), function (baseNode) {
		var baseId = freeElementIdOf(baseNode);
		if (!baseId || allowedIds[baseId]) return;
		var candidateNode = candidateRoot.querySelector('[data-fl-element-id="' + baseId + '"]');
		if (!candidateNode || candidateNode.outerHTML !== baseNode.outerHTML) stats.restoredElements += 1;
	});
	var mergedRoot = mergeFreeElementNodeForPreservation(baselineRoot, candidateRoot, baselineIds, allowedIds, allowAddedElements, stats);
	if (mergedRoot) {
		var nextHtml = sanitizeFreeHtml(mergedRoot.innerHTML || '');
		if (nextHtml) candidateSpec.freeDesign.html = nextHtml;
	}
	var editPlanNeedsCss = editPlan.some(function (entry) { return ['style', 'layout', 'move', 'resize', 'add', 'image', 'logo', 'palette', 'colour', 'format'].indexOf(entry.type) > -1; });
	var requestNeedsCss = /\b(colour|color|palette|accent|theme|background|style|layout|move|resize|bigger|smaller|larger|align|position|rotate|font|spacing|border|shadow|round|effect|decor|band|shape|grid|size|width|height|fix|image|photo|picture)\b/i.test(userText);
	var allowCssChanges = editPlan.length ? (editPlanNeedsCss || requestNeedsCss) : requestNeedsCss;
	if (!allowCssChanges) {
		candidateSpec.freeDesign.css = previousSpec.freeDesign.css || '';
		stats.protectedCssRules = parseFreeCssRules(previousSpec.freeDesign.css || '').length;
	} else {
		var cssResult = mergeFreeCssRulesForEdit(previousSpec.freeDesign.css || '', candidateSpec.freeDesign.css || '', allowedIds, baselineIds, baselineRoot, candidateRoot, allowAddedElements);
		candidateSpec.freeDesign.css = cssResult.css;
		stats.protectedCssRules = cssResult.protectedRules;
	}
	preserveTopLevelFieldsOnEdit(previousSpec, candidateSpec, userText, editPlan);
	return stats;
}


/* ══ Active-version patch edit engine ══ */
var AI_PATCH_ALLOWED_FIELDS = {
	headline: true, highlight: true, subheadline: true, kicker: true, badge: true,
	points: true, facts: true, offer: true, cta: true, links: true, contact: true,
	image: true, imageCredits: true, footer: true, caption: true,
	hashtags: true, palette: true, accent: true
};
var AI_PATCH_ALLOWED_OVERRIDE_FIELDS = {
	align: true, textColor: true, preset: true, fontSizeU: true, widthU: true,
	heightU: true, offsetXU: true, offsetYU: true, url: true, inlineBlock: true,
	ignoreAspectRatio: true
};
function shouldUsePatchEditMode(userText, promptOptions) {
	if (!DB || !DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return false;
	if (promptOptions && promptOptions.alternative) return false;
	if (promptOptions && promptOptions.scopedEditPlan) return true;
	if (promptOptions && promptOptions.forceFullHtml) return false;
	if (promptOptions && promptOptions.agent && promptOptions.agent.textOnly) return false;
	var text = String(userText || '').trim();
	if (!text) return false;
	if (/^WEB PAGE FLYER IMPORT/i.test(text)) return false;
	var explicitIds = extractExplicitElementIds(text);
	if (explicitIds.length && !requestMentionsWholeFlyerChange(text)) return true;
	if (isGlobalFlyerDesignRequest(text, [])) return false;
	return true;
}
function aiPatchCloneValue(value) {
	if (value === undefined) return undefined;
	try { return JSON.parse(JSON.stringify(value)); } catch (e) { return value; }
}
function aiPatchNextFreeElementNumber(html) {
	var ids = freeElementIdsFromHtml(html);
	var nextNumber = 1;
	Object.keys(ids).forEach(function (usedId) {
		var match = /^fl-el-(\d+)$/.exec(usedId);
		if (match) nextNumber = Math.max(nextNumber, parseInt(match[1], 10) + 1);
	});
	return nextNumber;
}
function aiPatchFindElement(root, elementId) {
	if (!root || !/^fl-el-\d+$/.test(String(elementId || ''))) return null;
	return root.querySelector('[data-fl-element-id="' + elementId + '"]');
}
function aiPatchSelectorElementIds(selector, root) {
	var ids = [];
	if (!root || !selector) return ids;
	splitCssSelectorList(selector).forEach(function (part) {
		var clean = normalizedSelectorPartForMatch(part);
		if (!clean || /^(\*|html|body|:root|\.fl-free-root)$/i.test(clean)) return;
		var nodes = [];
		try { nodes = root.querySelectorAll(clean); } catch (e) {
			try { nodes = root.matches && root.matches(clean) ? [root] : []; } catch (e2) { nodes = []; }
		}
		Array.prototype.forEach.call(nodes, function (node) {
			var idNode = node && node.closest ? node.closest('[data-fl-element-id]') : null;
			var elementId = idNode ? freeElementIdOf(idNode) : '';
			if (elementId && ids.indexOf(elementId) === -1) ids.push(elementId);
		});
	});
	return ids.slice(0, 12);
}
function aiPatchCssDeclarationList(rawDeclarations) {
	var list = [];
	var errors = [];
	var source = rawDeclarations;
	if (source && typeof source === 'object' && !Array.isArray(source)) {
		source = Object.keys(source).map(function (key) { return String(key) + ': ' + String(source[key]) + ';'; }).join('');
	}
	if (typeof source !== 'string' || !source.trim()) return { list: list, errors: ['CSS declarations are required.'] };
	String(source).split(';').forEach(function (part) {
		var trimmed = String(part || '').trim();
		if (!trimmed) return;
		var clean = sanitizeFreeCssDeclarations(trimmed);
		if (!clean) { errors.push('Invalid CSS declaration: ' + truncate(trimmed, 60)); return; }
		var colon = clean.indexOf(':');
		if (colon < 1) { errors.push('Invalid CSS declaration: ' + truncate(trimmed, 60)); return; }
		var rawProperty = clean.slice(0, colon).trim();
		var propertyKey = rawProperty.indexOf('--') === 0 ? rawProperty : rawProperty.toLowerCase();
		list.push({ key: propertyKey, declaration: clean });
	});
	if (!list.length && !errors.length) errors.push('CSS declarations are empty.');
	return { list: list, errors: errors };
}
function aiPatchParseCssRuleLine(line) {
	var trimmed = String(line || '').trim();
	if (!trimmed) return null;
	var open = trimmed.indexOf('{');
	var close = trimmed.lastIndexOf('}');
	if (open < 1 || close <= open) return null;
	var selector = trimmed.slice(0, open).trim();
	var body = trimmed.slice(open + 1, close).trim();
	if (!selector || !body) return null;
	return { selector: selector, body: body };
}
function aiPatchNormalizeCssSelector(rawSelector) {
	var selector = String(rawSelector || '').replace(/\s+/g, ' ').trim();
	if (!selector || selector.length > 200 || /[@{};]/.test(selector)) return '';
	return selector;
}
function aiPatchMergeCssRule(css, rawSelector, rawDeclarations) {
	var selector = aiPatchNormalizeCssSelector(rawSelector);
	if (!selector) return { ok: false, error: 'Invalid CSS selector.' };
	var parsed = aiPatchCssDeclarationList(rawDeclarations);
	if (parsed.errors.length) return { ok: false, error: parsed.errors[0] };
	var lines = String(css || '').split('\n');
	var found = false;
	for (var i = 0; i < lines.length; i++) {
		var rule = aiPatchParseCssRuleLine(lines[i]);
		if (!rule || rule.selector.replace(/\s+/g, ' ').trim() !== selector) continue;
		var declarations = [];
		var indexByKey = {};
		rule.body.split(';').forEach(function (part) {
			var clean = sanitizeFreeCssDeclarations(part);
			if (!clean) return;
			var colon = clean.indexOf(':');
			if (colon < 1) return;
			var rawProperty = clean.slice(0, colon).trim();
			var propertyKey = rawProperty.indexOf('--') === 0 ? rawProperty : rawProperty.toLowerCase();
			indexByKey[propertyKey] = declarations.length;
			declarations.push({ key: propertyKey, declaration: clean });
		});
		parsed.list.forEach(function (item) {
			if (indexByKey[item.key] !== undefined) declarations[indexByKey[item.key]].declaration = item.declaration;
			else { indexByKey[item.key] = declarations.length; declarations.push({ key: item.key, declaration: item.declaration }); }
		});
		lines[i] = selector + ' { ' + declarations.map(function (item) { return item.declaration; }).join(';') + '; }';
		found = true;
	}
	if (!found) {
		var newRule = sanitizeFreeCss(selector + ' { ' + parsed.list.map(function (item) { return item.declaration; }).join(';') + '; }');
		if (!newRule) return { ok: false, error: 'Could not add CSS rule "' + selector + '".' };
		lines.push(newRule);
	}
	return { ok: true, css: lines.join('\n') };
}
function aiPatchRemoveCssRule(css, rawSelector) {
	var selector = aiPatchNormalizeCssSelector(rawSelector);
	if (!selector) return { ok: false, error: 'Invalid CSS selector.' };
	var lines = String(css || '').split('\n');
	var kept = [];
	var found = false;
	lines.forEach(function (line) {
		var rule = aiPatchParseCssRuleLine(line);
		if (rule && rule.selector.replace(/\s+/g, ' ').trim() === selector) { found = true; return; }
		kept.push(line);
	});
	if (!found) return { ok: false, error: 'CSS rule not found: ' + selector };
	return { ok: true, css: kept.join('\n') };
}
function aiPatchValidateOverridePatch(rawOverride) {
	if (!rawOverride || typeof rawOverride !== 'object' || Array.isArray(rawOverride)) return { ok: false, error: 'setOverride requires an override object.' };
	var keys = Object.keys(rawOverride).filter(function (key) { return rawOverride[key] !== undefined; });
	if (!keys.length) return { ok: false, error: 'setOverride needs at least one override field.' };
	for (var i = 0; i < keys.length; i++) {
		var key = keys[i];
		var value = rawOverride[key];
		if (!Object.prototype.hasOwnProperty.call(AI_PATCH_ALLOWED_OVERRIDE_FIELDS, key)) return { ok: false, error: 'Unsupported override field "' + key + '".' };
		if (value === null || value === '') continue;
		if (key === 'align' && ['left', 'center', 'right'].indexOf(String(value).toLowerCase()) === -1) return { ok: false, error: 'Invalid align override.' };
		if (key === 'textColor' && !normalizeOverrideTextColor(value)) return { ok: false, error: 'Invalid textColor override.' };
		if (key === 'preset' && !freePresetById(String(value))) return { ok: false, error: 'Invalid preset override.' };
		if ((key === 'fontSizeU' || key === 'widthU' || key === 'heightU') && (!isFinite(parseFloat(value)) || parseFloat(value) <= 0)) return { ok: false, error: 'Invalid size override "' + key + '".' };
		if ((key === 'offsetXU' || key === 'offsetYU') && !isFinite(parseFloat(value))) return { ok: false, error: 'Invalid offset override "' + key + '".' };
		if (key === 'url' && !normalizeElementLinkUrl(value)) return { ok: false, error: 'Invalid url override.' };
		if (key === 'inlineBlock' && typeof value !== 'boolean') return { ok: false, error: 'inlineBlock must be true or false.' };
		if (key === 'ignoreAspectRatio' && typeof value !== 'boolean') return { ok: false, error: 'ignoreAspectRatio must be true or false.' };
	}
	return { ok: true, keys: keys };
}
function aiPatchApplyOverridePatch(currentOverride, rawOverride) {
	var validation = aiPatchValidateOverridePatch(rawOverride);
	if (!validation.ok) return validation;
	var merged = currentOverride && typeof currentOverride === 'object' ? Object.assign({}, currentOverride) : {};
	validation.keys.forEach(function (key) {
		var value = rawOverride[key];
		if (value === null || value === '' || ((key === 'inlineBlock' || key === 'ignoreAspectRatio') && value === false)) delete merged[key];
		else merged[key] = value;
	});
	return { ok: true, value: normalizeFreeElementOverride(merged) };
}
function normalizeAiPatchOperations(raw) {
	var list = [];
	if (Array.isArray(raw)) list = raw;
	else if (raw && typeof raw === 'object') {
		if (Array.isArray(raw.operations)) list = raw.operations;
		else if (Array.isArray(raw.ops)) list = raw.ops;
		else if (raw.patch && Array.isArray(raw.patch.operations)) list = raw.patch.operations;
		else if (raw.patch && Array.isArray(raw.patch.ops)) list = raw.patch.ops;
	}
	var operations = [];
	var errors = [];
	if (!Array.isArray(list) || !list.length) return { operations: operations, errors: ['Patch response has no operations.'] };
	if (list.length > 40) return { operations: operations, errors: ['Patch response has too many operations (maximum 40).'] };
	list.forEach(function (entry, index) {
		var prefix = 'Operation ' + (index + 1);
		if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { errors.push(prefix + ' is not an object.'); return; }
		var rawOp = cleanText(entry.op || entry.operation || entry.kind || '', 40).toLowerCase().replace(/[_-]/g, '');
		var opName = '';
		if (rawOp === 'settext' || rawOp === 'text' || rawOp === 'updatetext') opName = 'setText';
		else if (rawOp === 'sethtml' || rawOp === 'html' || rawOp === 'innerhtml' || rawOp === 'replacehtml') opName = 'setHtml';
		else if (rawOp === 'setattribute' || rawOp === 'attribute' || rawOp === 'setattr' || rawOp === 'attr') opName = 'setAttribute';
		else if (rawOp === 'setoverride' || rawOp === 'override') opName = 'setOverride';
		else if (rawOp === 'setcssrule' || rawOp === 'updatecssrule' || rawOp === 'cssrule' || rawOp === 'setcss') opName = 'setCssRule';
		else if (rawOp === 'removecssrule' || rawOp === 'deletecssrule') opName = 'removeCssRule';
		else if (rawOp === 'insertelement' || rawOp === 'insert' || rawOp === 'addelement') opName = 'insertElement';
		else if (rawOp === 'removeelement' || rawOp === 'remove' || rawOp === 'deleteelement' || rawOp === 'delete') opName = 'removeElement';
		else if (rawOp === 'setimage' || rawOp === 'image' || rawOp === 'updateimage') opName = 'setImage';
		else if (rawOp === 'setfield' || rawOp === 'field' || rawOp === 'setvalue') opName = 'setField';
		if (!opName) { errors.push(prefix + ' uses unsupported op "' + (entry.op || entry.operation || '') + '".'); return; }
		var targetId = cleanText(entry.targetId || entry.elementId || entry.target || entry.id || '', 30);
		var normalizedOp = { op: opName };
		function requireTarget() {
			if (!/^fl-el-\d+$/.test(targetId)) { errors.push(prefix + ' (' + opName + ') needs a valid existing targetId like "fl-el-3".'); return false; }
			normalizedOp.targetId = targetId;
			return true;
		}
		if (opName === 'setText') {
			if (!requireTarget()) return;
			if (typeof entry.text !== 'string' && typeof entry.text !== 'number') { errors.push(prefix + ' (setText) needs a text string.'); return; }
			normalizedOp.text = String(entry.text).slice(0, 4000);
		} else if (opName === 'setHtml') {
			if (!requireTarget()) return;
			var htmlValue = entry.html !== undefined ? entry.html : entry.value;
			if (typeof htmlValue !== 'string' || !htmlValue.trim()) { errors.push(prefix + ' (setHtml) needs an html string.'); return; }
			normalizedOp.html = htmlValue.slice(0, 12000);
		} else if (opName === 'setAttribute') {
			if (!requireTarget()) return;
			var attrName = cleanText(entry.name || entry.attribute || entry.attr || '', 60);
			if (!/^[a-zA-Z_:][-a-zA-Z0-9_:.]*$/.test(attrName) || /^on/i.test(attrName) || attrName.toLowerCase() === 'data-fl-element-id') {
				errors.push(prefix + ' (setAttribute) has an invalid attribute name.');
				return;
			}
			normalizedOp.name = attrName;
			normalizedOp.value = entry.value === null || entry.value === undefined ? '' : String(entry.value).slice(0, 2000);
		} else if (opName === 'setOverride') {
			if (!requireTarget()) return;
			var overridePatch = entry.override !== undefined ? entry.override : (entry.overrides !== undefined ? entry.overrides : entry.style);
			var overrideValidation = aiPatchValidateOverridePatch(overridePatch);
			if (!overrideValidation.ok) { errors.push(prefix + ' (setOverride): ' + overrideValidation.error); return; }
			normalizedOp.override = aiPatchCloneValue(overridePatch);
			normalizedOp.overrideKeys = overrideValidation.keys;
		} else if (opName === 'setCssRule') {
			var selector = aiPatchNormalizeCssSelector(entry.selector || entry.rule || '');
			if (!selector) { errors.push(prefix + ' (setCssRule) needs a valid selector.'); return; }
			var declarationsValue = entry.declarations !== undefined ? entry.declarations : (entry.css !== undefined ? entry.css : (entry.value !== undefined ? entry.value : (entry.body !== undefined ? entry.body : '')));
			var declParsed = aiPatchCssDeclarationList(declarationsValue);
			if (declParsed.errors.length) { errors.push(prefix + ' (setCssRule): ' + declParsed.errors[0]); return; }
			normalizedOp.selector = selector;
			normalizedOp.declarations = declarationsValue;
		} else if (opName === 'removeCssRule') {
			var removeSelector = aiPatchNormalizeCssSelector(entry.selector || entry.rule || '');
			if (!removeSelector) { errors.push(prefix + ' (removeCssRule) needs a valid selector.'); return; }
			normalizedOp.selector = removeSelector;
		} else if (opName === 'insertElement') {
			var htmlSnippet = entry.html !== undefined ? entry.html : entry.markup;
			if (typeof htmlSnippet !== 'string' || !htmlSnippet.trim()) { errors.push(prefix + ' (insertElement) needs an html string.'); return; }
			var afterId = cleanText(entry.afterId || entry.after || '', 30);
			var beforeId = cleanText(entry.beforeId || entry.before || '', 30);
			var insideId = cleanText(entry.insideId || entry.parentId || entry.inside || '', 30);
			var position = String(entry.position || '').toLowerCase();
			if (!afterId && !beforeId && !insideId && targetId && (position === 'after' || position === 'before' || position === 'inside' || position === 'append' || position === 'prepend')) {
				if (position === 'after') afterId = targetId;
				else if (position === 'before') beforeId = targetId;
				else insideId = targetId;
			}
			if (afterId && !/^fl-el-\d+$/.test(afterId)) { errors.push(prefix + ' (insertElement) afterId must be an existing element ID.'); return; }
			if (beforeId && !/^fl-el-\d+$/.test(beforeId)) { errors.push(prefix + ' (insertElement) beforeId must be an existing element ID.'); return; }
			if (insideId && !/^fl-el-\d+$/.test(insideId)) { errors.push(prefix + ' (insertElement) insideId must be an existing element ID.'); return; }
			if (!afterId && !beforeId && !insideId) { errors.push(prefix + ' (insertElement) needs afterId, beforeId or insideId.'); return; }
			normalizedOp.html = htmlSnippet.slice(0, 12000);
			if (afterId) normalizedOp.afterId = afterId;
			if (beforeId) normalizedOp.beforeId = beforeId;
			if (insideId) normalizedOp.insideId = insideId;
			normalizedOp.insidePosition = position === 'prepend' ? 'prepend' : 'append';
		} else if (opName === 'removeElement') {
			if (!requireTarget()) return;
		} else if (opName === 'setImage') {
			if (!requireTarget()) return;
			var srcValue = String(entry.src !== undefined ? entry.src : (entry.url || '')).trim();
			if (!srcValue) { errors.push(prefix + ' (setImage) needs a src URL.'); return; }
			var isImageToken = /^\{\{\s*IMAGE\s*[:|-]?\s*[A-Za-z0-9_-]+\s*\}\}$/i.test(srcValue) || /^fl-image:/i.test(srcValue);
			if (!isImageToken && !safeImageUrl(srcValue)) { errors.push(prefix + ' (setImage) has an invalid or unsafe src URL.'); return; }
			normalizedOp.src = srcValue.slice(0, 2000);
			if (entry.alt !== undefined) normalizedOp.alt = cleanText(entry.alt, 120);
		} else if (opName === 'setField') {
			var field = cleanText(entry.field || entry.name || entry.key || '', 40).toLowerCase();
			if (!Object.prototype.hasOwnProperty.call(AI_PATCH_ALLOWED_FIELDS, field)) { errors.push(prefix + ' (setField) has unsupported field "' + (entry.field || entry.name || '') + '".'); return; }
			if (!Object.prototype.hasOwnProperty.call(entry, 'value')) { errors.push(prefix + ' (setField) needs a value.'); return; }
			normalizedOp.field = field;
			normalizedOp.value = aiPatchCloneValue(entry.value);
		}
		operations.push(normalizedOp);
	});
	return { operations: operations, errors: errors };
}
function aiPatchDerivedEditPlan(operations, baselineRoot) {
	var entries = [];
	(operations || []).forEach(function (operation, index) {
		var entry = { id: 'patch-' + (index + 1), change: '', type: 'other', targetIds: [] };
		if (operation.op === 'setText' || operation.op === 'setHtml') {
			entry.type = 'text'; entry.targetIds = [operation.targetId];
			entry.change = (operation.op === 'setText' ? 'Change text in ' : 'Change HTML in ') + operation.targetId;
		} else if (operation.op === 'setAttribute') {
			entry.type = /^(class|style)$/i.test(operation.name) ? 'style' : 'text';
			entry.targetIds = [operation.targetId];
			entry.change = 'Set ' + operation.name + ' on ' + operation.targetId;
		} else if (operation.op === 'setOverride') {
			entry.type = 'style'; entry.targetIds = [operation.targetId];
			entry.change = 'Change override on ' + operation.targetId + ' (' + (operation.overrideKeys || []).join(', ') + ')';
		} else if (operation.op === 'setCssRule' || operation.op === 'removeCssRule') {
			entry.type = 'style';
			entry.targetIds = aiPatchSelectorElementIds(operation.selector, baselineRoot);
			entry.change = (operation.op === 'setCssRule' ? 'Update CSS rule ' : 'Remove CSS rule ') + operation.selector;
		} else if (operation.op === 'insertElement') {
			entry.type = 'add'; entry.change = 'Add element ' + (operation.afterId ? 'after ' + operation.afterId : (operation.beforeId ? 'before ' + operation.beforeId : 'inside ' + operation.insideId));
		} else if (operation.op === 'removeElement') {
			entry.type = 'remove'; entry.targetIds = [operation.targetId]; entry.change = 'Remove element ' + operation.targetId;
		} else if (operation.op === 'setImage') {
			entry.type = 'image'; entry.targetIds = [operation.targetId]; entry.change = 'Update image ' + operation.targetId;
		} else if (operation.op === 'setField') {
			var fieldType = 'text';
			if (operation.field === 'palette' || operation.field === 'accent') fieldType = 'colour';
			else if (operation.field === 'logo') fieldType = 'logo';
			else if (operation.field === 'image' || operation.field === 'imageCredits') fieldType = 'image';
			entry.type = fieldType;
			entry.change = 'Set field ' + operation.field;
		}
		entries.push(entry);
	});
	return entries;
}
function aiPatchDefaultSummary(operations) {
	var parts = [];
	(operations || []).slice(0, 4).forEach(function (operation) {
		if (operation.op === 'setText') parts.push('updated text in ' + operation.targetId);
		else if (operation.op === 'setHtml') parts.push('updated HTML in ' + operation.targetId);
		else if (operation.op === 'setAttribute') parts.push('set ' + operation.name + ' on ' + operation.targetId);
		else if (operation.op === 'setOverride') parts.push('updated style override on ' + operation.targetId);
		else if (operation.op === 'setCssRule') parts.push('updated CSS rule ' + operation.selector);
		else if (operation.op === 'removeCssRule') parts.push('removed CSS rule ' + operation.selector);
		else if (operation.op === 'insertElement') parts.push('added an element');
		else if (operation.op === 'removeElement') parts.push('removed ' + operation.targetId);
		else if (operation.op === 'setImage') parts.push('updated image ' + operation.targetId);
		else if (operation.op === 'setField') parts.push('set ' + operation.field);
		else parts.push(operation.op);
	});
	if ((operations || []).length > 4) parts.push('+' + (operations.length - 4) + ' more');
	return cleanText('Patched the active flyer: ' + parts.join('; '), 240);
}
function scopedProtectedSignatureHtml(elementNode, allowedIdMap) {
	var cloneNode = elementNode.cloneNode(true);
	Array.prototype.forEach.call(cloneNode.querySelectorAll('[data-fl-element-id]'), function (nestedNode) {
		var nestedId = freeElementIdOf(nestedNode);
		if (nestedId && allowedIdMap[nestedId] && nestedNode.parentNode) nestedNode.parentNode.removeChild(nestedNode);
	});
	return cloneNode.outerHTML;
}
function applyAiPatchToSpec(baseSpec, parsed, formatId, scopePlan) {
	var normalizedBase = normalizeFlyerSpec(baseSpec, formatId);
	if (normalizedBase) baseSpec = normalizedBase;
	if (!baseSpec || !baseSpec.freeDesign || !baseSpec.freeDesign.html) return { ok: false, error: 'There is no existing free-design flyer to patch.' };
	var normalizedOps = normalizeAiPatchOperations(parsed);
	if (normalizedOps.errors.length) return { ok: false, error: normalizedOps.errors[0] };
	var operations = normalizedOps.operations;
	if (!operations.length) return { ok: false, error: 'Patch response has no operations.' };
	var originalHtml = String(baseSpec.freeDesign.html || '');
	var originalCss = String(baseSpec.freeDesign.css || '');
	var baselineRoot = document.createElement('div');
	baselineRoot.innerHTML = sanitizeFreeHtml(originalHtml);
	ensureFreeElementIds(baselineRoot);
	var root = document.createElement('div');
	root.innerHTML = sanitizeFreeHtml(originalHtml);
	ensureFreeElementIds(root);
	var nextNumber = aiPatchNextFreeElementNumber(root.innerHTML);
	var workingCss = originalCss;
	var working = aiPatchCloneValue(baseSpec) || {};
	var rawOverrides = aiPatchCloneValue(baseSpec.freeOverrides) || {};
	delete working.freeDesign;
	delete working.staticLayout;
	working.freeHtml = originalHtml;
	working.freeCss = originalCss;
	var htmlTouched = false;
	var cssTouched = false;
	var fieldsTouched = false;
	var appliedOps = [];
	function patchFail(message) { return { ok: false, error: message }; }
	var scopedEditPlan = scopePlan && Array.isArray(scopePlan.targetIds) && scopePlan.targetIds.length ? scopePlan : null;
	var scopeAllowedIds = {};
	function scopeAllowsId(elementId) { return !!(elementId && scopeAllowedIds[elementId]); }
	if (scopedEditPlan) {
		var missingScopeTargets = [];
		scopedEditPlan.targetIds.forEach(function (targetId) {
			var targetNode = aiPatchFindElement(baselineRoot, targetId);
			if (!targetNode) { missingScopeTargets.push(targetId); return; }
			scopeAllowedIds[targetId] = true;
			Array.prototype.forEach.call(targetNode.querySelectorAll('[data-fl-element-id]'), function (descendantNode) {
				var descendantId = freeElementIdOf(descendantNode);
				if (descendantId) scopeAllowedIds[descendantId] = true;
			});
		});
		if (missingScopeTargets.length) return patchFail('Scoped edit target ID(s) no longer exist: ' + missingScopeTargets.join(', ') + '.');
		if (parsed.fields && typeof parsed.fields === 'object' && !Array.isArray(parsed.fields)) {
			var changedTopField = false;
			Object.keys(parsed.fields).forEach(function (fieldName) {
				var normalizedField = cleanText(fieldName, 40).toLowerCase();
				if (!Object.prototype.hasOwnProperty.call(AI_PATCH_ALLOWED_FIELDS, normalizedField)) return;
				var beforeValue = baseSpec[normalizedField] === undefined ? null : baseSpec[normalizedField];
				if (JSON.stringify(parsed.fields[fieldName]) !== JSON.stringify(beforeValue)) changedTopField = true;
			});
			if (changedTopField) return patchFail('Scoped edit cannot change top-level fields; only the approved block IDs may change.');
		}
		if (parsed.palette !== undefined && String(parsed.palette || '') !== String(baseSpec.palette || '')) return patchFail('Scoped edit cannot change the palette; only the approved block IDs may change.');
		if (parsed.accent !== undefined && String(parsed.accent || '') !== String(baseSpec.accent || '')) return patchFail('Scoped edit cannot change the accent colour; only the approved block IDs may change.');
		if (parsed.image && typeof parsed.image === 'object' && JSON.stringify(parsed.image) !== JSON.stringify(baseSpec.image || null)) return patchFail('Scoped edit cannot change the image field; only the approved block IDs may change.');
		if (Array.isArray(parsed.imageCredits) && JSON.stringify(parsed.imageCredits) !== JSON.stringify(baseSpec.imageCredits || null)) return patchFail('Scoped edit cannot change image credits; only the approved block IDs may change.');
	}
	for (var oi = 0; oi < operations.length; oi++) {
		var operation = operations[oi];
		var opLabel = 'Operation ' + (oi + 1) + ' (' + operation.op + ')';
		var node = operation.targetId ? aiPatchFindElement(root, operation.targetId) : null;
		if (operation.op === 'setText' || operation.op === 'setHtml' || operation.op === 'setAttribute' || operation.op === 'setOverride' || operation.op === 'setImage' || operation.op === 'removeElement') {
			if (!node) return patchFail(opLabel + ': target ' + operation.targetId + ' does not exist in the active flyer.');
		}
		if (scopedEditPlan) {
		if (operation.op === 'setField') return patchFail(opLabel + ': scoped edits cannot use setField - only approved block operations are allowed.');
		if (operation.op === 'setCssRule' || operation.op === 'removeCssRule') {
			var selectorMatchedIds = aiPatchSelectorElementIds(operation.selector, baselineRoot);
			if (!selectorMatchedIds.length) return patchFail(opLabel + ": selector \"" + truncate(operation.selector, 50) + "\" does not target an approved block.");
			var selectorOutsideIds = selectorMatchedIds.filter(function (matchedId) { return !scopeAllowsId(matchedId); });
			if (selectorOutsideIds.length) return patchFail(opLabel + ": selector would affect protected block(s) " + selectorOutsideIds.slice(0, 4).join(", ") + ".");
		}
		if (operation.op === 'insertElement') {
			if (operation.afterId || operation.beforeId) return patchFail(opLabel + ': scoped edits may insert only inside an approved block using insideId.');
			if (!scopeAllowsId(operation.insideId)) return patchFail(opLabel + ': insert reference ' + (operation.insideId || '') + ' is outside the approved scope.');
		}
		if (operation.targetId && !scopeAllowsId(operation.targetId)) return patchFail(opLabel + ': target ' + operation.targetId + ' is outside the approved scope.');
		if (operation.op === 'setHtml') {
			var scopedSnippetClean = sanitizeFreeHtml(operation.html, { assignElementIds: false });
			if (scopedSnippetClean) {
				var scopedSnippetRoot = document.createElement('div');
				scopedSnippetRoot.innerHTML = scopedSnippetClean;
				var foreignSnippetIds = [];
				Array.prototype.forEach.call(scopedSnippetRoot.querySelectorAll('[data-fl-element-id]'), function (snippetNode) {
					var snippetId = freeElementIdOf(snippetNode);
					if (snippetId && !scopeAllowsId(snippetId) && foreignSnippetIds.indexOf(snippetId) === -1) foreignSnippetIds.push(snippetId);
				});
				if (foreignSnippetIds.length) return patchFail(opLabel + ': setHtml includes element ID(s) outside the approved scope: ' + foreignSnippetIds.slice(0, 4).join(', ') + '.');
			}
		}
		}
		if (operation.op === 'setText') {
			var textTag = String(node.tagName || '').toLowerCase();
			if (textTag === 'img' || textTag === 'br' || textTag === 'hr') return patchFail(opLabel + ': ' + operation.targetId + ' cannot contain text.');
			node.textContent = operation.text;
			htmlTouched = true;
		} else if (operation.op === 'setHtml') {
			var htmlTag = String(node.tagName || '').toLowerCase();
			if (htmlTag === 'img' || htmlTag === 'br' || htmlTag === 'hr') return patchFail(opLabel + ': ' + operation.targetId + ' cannot contain inner HTML.');
			var cleanSnippet = sanitizeFreeHtml(operation.html, { assignElementIds: false });
			if (!cleanSnippet && operation.html.trim()) return patchFail(opLabel + ': the HTML snippet was empty after sanitization.');
			node.innerHTML = cleanSnippet;
			htmlTouched = true;
		} else if (operation.op === 'setAttribute') {
			if (operation.name.toLowerCase() === 'data-fl-element-id') return patchFail(opLabel + ': data-fl-element-id cannot be changed.');
			if (operation.value === '') node.removeAttribute(operation.name);
			else node.setAttribute(operation.name, operation.value);
			htmlTouched = true;
		} else if (operation.op === 'setOverride') {
			var overrideResult = aiPatchApplyOverridePatch(rawOverrides[operation.targetId], operation.override);
			if (!overrideResult.ok) return patchFail(opLabel + ': ' + overrideResult.error);
			if (overrideResult.value) rawOverrides[operation.targetId] = overrideResult.value;
			else delete rawOverrides[operation.targetId];
			fieldsTouched = true;
		} else if (operation.op === 'setCssRule') {
			var cssMerge = aiPatchMergeCssRule(workingCss, operation.selector, operation.declarations);
			if (!cssMerge.ok) return patchFail(opLabel + ': ' + cssMerge.error);
			workingCss = cssMerge.css;
			cssTouched = true;
		} else if (operation.op === 'removeCssRule') {
			var cssRemove = aiPatchRemoveCssRule(workingCss, operation.selector);
			if (!cssRemove.ok) return patchFail(opLabel + ': ' + cssRemove.error);
			workingCss = cssRemove.css;
			cssTouched = true;
		} else if (operation.op === 'insertElement') {
			var referenceId = operation.afterId || operation.beforeId || operation.insideId;
			var referenceNode = aiPatchFindElement(root, referenceId);
			if (!referenceNode) return patchFail(opLabel + ': reference element ' + referenceId + ' does not exist in the active flyer.');
			var cleanInsertHtml = sanitizeFreeHtml(operation.html);
			if (!cleanInsertHtml) return patchFail(opLabel + ': the inserted HTML was empty after sanitization.');
			var fragment = document.createElement('div');
			fragment.innerHTML = cleanInsertHtml;
			if (!fragment.querySelector('*')) return patchFail(opLabel + ': the inserted HTML has no element.');
			var fragmentNodes = Array.prototype.slice.call(fragment.querySelectorAll('*'));
			fragmentNodes.forEach(function (fragmentNode) { fragmentNode.removeAttribute('data-fl-element-id'); });
			fragmentNodes.forEach(function (fragmentNode) {
				if (!isFreeElementIdTarget(fragmentNode)) return;
				fragmentNode.setAttribute('data-fl-element-id', 'fl-el-' + nextNumber);
				nextNumber += 1;
			});
			var nodesToInsert = Array.prototype.slice.call(fragment.childNodes);
			if (operation.afterId) {
				var afterParent = referenceNode.parentNode;
				var afterNext = referenceNode.nextSibling;
				nodesToInsert.forEach(function (newNode) { afterParent.insertBefore(newNode, afterNext); });
			} else if (operation.beforeId) {
				var beforeParent = referenceNode.parentNode;
				nodesToInsert.forEach(function (newNode) { beforeParent.insertBefore(newNode, referenceNode); });
			} else if (operation.insidePosition === 'prepend') {
				var prependBefore = referenceNode.firstChild;
				nodesToInsert.forEach(function (newNode) { referenceNode.insertBefore(newNode, prependBefore); });
			} else {
				nodesToInsert.forEach(function (newNode) { referenceNode.appendChild(newNode); });
			}
			htmlTouched = true;
		} else if (operation.op === 'removeElement') {
			var parentNode = node.parentNode;
			if (!parentNode) return patchFail(opLabel + ': target ' + operation.targetId + ' has no parent.');
			parentNode.removeChild(node);
			if (!root.querySelector('[data-fl-element-id]')) return patchFail(opLabel + ': removing ' + operation.targetId + ' would leave the flyer empty.');
			htmlTouched = true;
		} else if (operation.op === 'setImage') {
			var imageTag = String(node.tagName || '').toLowerCase();
			if (imageTag !== 'img') return patchFail(opLabel + ': target ' + operation.targetId + ' is not an img element.');
			node.setAttribute('src', operation.src);
			if (operation.alt !== undefined) node.setAttribute('alt', operation.alt);
			else if (!node.getAttribute('alt')) node.setAttribute('alt', 'Flyer photo');
			node.removeAttribute('data-fl-image-area');
			htmlTouched = true;
		} else if (operation.op === 'setField') {
			if (operation.value === null) delete working[operation.field];
			else working[operation.field] = aiPatchCloneValue(operation.value);
			fieldsTouched = true;
		} else {
			return patchFail(opLabel + ': unsupported operation.');
		}
		appliedOps.push(operation);
	}
	if (scopedEditPlan) {
		var outsideChangedIds = [];
		Array.prototype.forEach.call(baselineRoot.querySelectorAll('[data-fl-element-id]'), function (beforeNode) {
			var beforeId = freeElementIdOf(beforeNode);
			if (!beforeId || scopeAllowedIds[beforeId]) return;
			var afterNode = aiPatchFindElement(root, beforeId);
			if (!afterNode || scopedProtectedSignatureHtml(afterNode, scopeAllowedIds) !== scopedProtectedSignatureHtml(beforeNode, scopeAllowedIds)) outsideChangedIds.push(beforeId);
		});
		if (outsideChangedIds.length) return patchFail('Scoped edit blocked: protected block(s) would change: ' + outsideChangedIds.slice(0, 4).join(', ') + '.');
	}
	if (!scopedEditPlan && parsed.fields && typeof parsed.fields === 'object' && !Array.isArray(parsed.fields)) {
		Object.keys(parsed.fields).forEach(function (field) {
			var normalizedField = cleanText(field, 40).toLowerCase();
			if (!Object.prototype.hasOwnProperty.call(AI_PATCH_ALLOWED_FIELDS, normalizedField)) return;
			if (parsed.fields[field] === null) delete working[normalizedField];
			else working[normalizedField] = aiPatchCloneValue(parsed.fields[field]);
			fieldsTouched = true;
		});
	}
	if (!scopedEditPlan && parsed.palette !== undefined) { working.palette = parsed.palette; fieldsTouched = true; }
	if (!scopedEditPlan && parsed.accent !== undefined) { working.accent = parsed.accent; fieldsTouched = true; }
	if (!scopedEditPlan && parsed.image && typeof parsed.image === 'object') working.image = aiPatchCloneValue(parsed.image);
if (!scopedEditPlan && Array.isArray(parsed.imageCredits)) working.imageCredits = aiPatchCloneValue(parsed.imageCredits);
	if (htmlTouched) {
		ensureFreeElementIds(root);
		var patchedHtml = sanitizeFreeHtml(root.innerHTML);
		if (!patchedHtml) return patchFail('The patched HTML is empty after sanitization.');
		working.freeHtml = patchedHtml;
	} else {
		working.freeHtml = originalHtml;
	}
	if (cssTouched) working.freeCss = sanitizeFreeCss(workingCss);
	else working.freeCss = originalCss;
	working.freeOverrides = rawOverrides;
	var summary = cleanText(parsed.summary, 240) || aiPatchDefaultSummary(appliedOps);
	var suggestions = normalizeSuggestions(parsed.suggestions);
	working.summary = summary;
	working.suggestions = suggestions;
	var normalizedSpec = normalizeFlyerSpec(working, formatId);
	if (!normalizedSpec) return patchFail('The patched flyer is invalid or missing required content.');
	var baseRootForPlan = document.createElement('div');
	baseRootForPlan.innerHTML = sanitizeFreeHtml(originalHtml);
	ensureFreeElementIds(baseRootForPlan);
	var derivedPlan = aiPatchDerivedEditPlan(appliedOps, baseRootForPlan);
	var explicitPlan = normalizeAiEditPlan(parsed.editPlan || parsed.changes || parsed.changePlan);
	var editPlan = explicitPlan.length ? explicitPlan.slice() : derivedPlan;
	if (explicitPlan.length) {
		derivedPlan.forEach(function (derivedEntry) {
			var covered = explicitPlan.some(function (entry) {
				if (derivedEntry.targetIds.length) return derivedEntry.targetIds.every(function (id) { return entry.targetIds.indexOf(id) > -1; });
				return entry.type === derivedEntry.type && entry.change && derivedEntry.change && entry.change.toLowerCase() === derivedEntry.change.toLowerCase();
			});
			if (!covered) editPlan.push(derivedEntry);
		});
	}
	return {
		ok: true, spec: normalizedSpec, summary: summary, suggestions: suggestions, editPlan: editPlan,
		operations: appliedOps,
		meta: {
			operationCount: appliedOps.length,
			operationTypes: appliedOps.map(function (operation) { return operation.op; }),
			htmlTouched: htmlTouched, cssTouched: cssTouched, fieldsTouched: fieldsTouched,
			scopedEdit: !!scopedEditPlan,
			scopeAllowedIds: Object.keys(scopeAllowedIds),
			targetIds: derivedPlan.reduce(function (ids, entry) { (entry.targetIds || []).forEach(function (id) { if (ids.indexOf(id) === -1) ids.push(id); }); return ids; }, [])
		}
	};
}

/* ══ Free HTML/CSS flyer renderer ══ */
function flyerFrameStyle(palette, format) {
	return 'width:' + format.w + 'px;height:' + format.h + 'px;--u:' + (format.w / 100).toFixed(3) + 'px;' +
		'--w:' + format.w + 'px;--h:' + format.h + 'px;' +
		'--accent:' + palette.accent + ';--on-accent:' + palette.onAccent + ';--soft:' + palette.soft + ';';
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
function normalizeImageCredits(raw) {
	var out = [];
	var seen = {};
	(Array.isArray(raw) ? raw : []).forEach(function (item) {
		if (!item || typeof item !== 'object') return;
		var credit = cleanText(item.credit, 180);
		if (!credit) return;
		var url = usableImageUrl(item.url);
		var creditUrl = safeUrl(item.creditUrl || item.sourceUrl || '');
		var license = cleanText(item.license, 120);
		var creditRequired = item.creditRequired === false ? false : (item.creditRequired === true ? true : imageCreditIsRequired({ credit: credit, license: license }));
		var key = (url || '') + '|' + credit.toLowerCase();
		if (seen[key]) return;
		seen[key] = true;
		out.push({ url: url, credit: credit, creditUrl: creditUrl, license: license, creditRequired: creditRequired });
	});
	return out.slice(0, 4);
}
function photoCreditText(spec) {
	if (!spec) return '';
	var parts = [];
	var seen = {};
	function addCredit(image) {
		if (!image || !image.credit || !imageCreditIsRequired(image)) return;
		var credit = cleanText(image.credit, 180);
		if (!credit) return;
		var key = credit.toLowerCase();
		if (seen[key]) return;
		seen[key] = true;
		if (!/^photo\b/i.test(credit)) credit = 'Photo: ' + credit;
		parts.push(credit);
	}
	addCredit(spec.image);
	(spec.imageCredits || []).forEach(addCredit);
	return parts.slice(0, 2).join(' · ');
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
function freeLogoHtml(spec) {
	var settings = flyerLogoSettings(spec);
	if (!settings) return '';
	var hiddenClass = isTargetHidden(spec, 'logo') ? ' fl-hidden-element' : '';
	return '<span class="fl-free-logo ' + flyerLogoClassNames(settings) + hiddenClass + '"><img class="fl-logo" src="' + escAttr(settings.url) + '" alt="' + escAttr(settings.alt) + '" /></span>';
}
function validFormatById(id) {
	var wanted = String(id || '');
	for (var i = 0; i < FORMATS.length; i++) if (FORMATS[i].id === wanted) return FORMATS[i];
	return null;
}
function freeDesignFormatFit(spec, format, preferredSourceFormatId) {
	if (!spec || !format || !spec.freeDesign || !spec.freeDesign.html) return null;
	var sourceFormat = validFormatById(preferredSourceFormatId);
	if (sourceFormat) {
		if (sourceFormat.id === format.id) return null;
	} else if (spec.staticLayout && spec.staticLayout.kind === 'free' && spec.staticLayout.formatId) {
		var layoutFormat = validFormatById(spec.staticLayout.formatId);
		if (layoutFormat && layoutFormat.id !== format.id) sourceFormat = layoutFormat;
	}
	if (!sourceFormat || sourceFormat.id === format.id) return null;
	var creditText = photoCreditText(spec);
	var sourceDesignHeight = sourceFormat.h - (creditText ? (sourceFormat.w / 100) * 2 : 0);
	var targetDesignHeight = format.h - (creditText ? (format.w / 100) * 2 : 0);
	var fitScale = Math.min(format.w / sourceFormat.w, targetDesignHeight / sourceDesignHeight);
	if (!isFinite(fitScale) || fitScale <= 0) return null;
	return {
		sourceFormat: sourceFormat,
		scale: Math.round(fitScale * 10000) / 10000,
		sourceDesignHeight: Math.round(sourceDesignHeight * 1000) / 1000,
		centerOffsetY: creditText ? Math.round(((format.w / 100) * 2 / 2) * 1000) / 1000 : 0
	};
}
function applyFreeImageAreaPlaceholders(cleanHtml) {
	if (!cleanHtml || typeof DOMParser === 'undefined') return cleanHtml;
	try {
		var doc = new DOMParser().parseFromString('<div id="fl-image-area-root">' + cleanHtml + '</div>', 'text/html');
		var root = doc.getElementById('fl-image-area-root');
		if (!root) return cleanHtml;
		var placeholders = Array.prototype.slice.call(root.querySelectorAll('img[data-fl-image-area]'));
		placeholders.forEach(function (imageNode) {
			if (!imageNode || imageNode.getAttribute('src')) return;
			var areaNode = doc.createElement('div');
			var attributes = imageNode.attributes || [];
			for (var index = 0; index < attributes.length; index++) {
				var attributeName = String(attributes[index].name || '');
				if (attributeName === 'src' || attributeName === 'alt' || attributeName === 'data-fl-image-area') continue;
				areaNode.setAttribute(attributeName, attributes[index].value);
			}
			var inlineStyleText = String(imageNode.getAttribute('style') || '');
			var widthAttribute = String(imageNode.getAttribute('width') || '').trim();
			var heightAttribute = String(imageNode.getAttribute('height') || '').trim();
			if (!/width\s*:/i.test(inlineStyleText)) {
				if (/^\d+(\.\d+)?$/.test(widthAttribute)) areaNode.style.width = widthAttribute + 'px';
				else if (/^\d+(\.\d+)?%$/.test(widthAttribute)) areaNode.style.width = widthAttribute;
			}
			if (!/height\s*:/i.test(inlineStyleText)) {
				if (/^\d+(\.\d+)?$/.test(heightAttribute)) areaNode.style.height = heightAttribute + 'px';
				else if (/^\d+(\.\d+)?%$/.test(heightAttribute)) areaNode.style.height = heightAttribute;
			}
			var className = String(imageNode.getAttribute('class') || '').trim();
			areaNode.className = (className ? className + ' ' : '') + 'fl-image-area';
			areaNode.setAttribute('data-fl-image-area', 'true');
			areaNode.setAttribute('role', 'img');
			areaNode.setAttribute('aria-label', cleanText(imageNode.getAttribute('alt') || '', 120) || 'Image area');
			if (imageNode.parentNode) imageNode.parentNode.replaceChild(areaNode, imageNode);
		});
		return root.innerHTML || cleanHtml;
	} catch (e) { return cleanHtml; }
}
function renderFreeFlyerHtml(spec, format, options) {
	var freeDesign = spec.freeDesign || {};
	var cleanHtml = sanitizeFreeHtml(freeDesign.html || '');
	if (!cleanHtml) return '';
	cleanHtml = applyFreeImageAreaPlaceholders(cleanHtml);
	var freeFit = options && options.freeFit;
	if (!freeFit && !options) freeFit = freeDesignFormatFit(spec, format, '');
	var cssScopeToken = normalizeCssScopeToken(options && options.cssScopeToken);
	var cssScopeSelector = flyerCssScopeSelector(cssScopeToken);
	cleanHtml = rewriteFreeHtmlIds(cleanHtml, cssScopeToken);
	var layoutFormat = freeFit ? freeFit.sourceFormat : format;
	var scopedCss = scopeFreeCss(rewriteFreeCssIdReferences(sanitizeFreeCss(freeDesign.css || ''), cssScopeToken), cssScopeSelector);
	var freeOverrideCss = buildFreeOverrideCss(spec, cssScopeSelector);
	var ignoreStaticLayout = !!(options && options.ignoreStaticLayout);
	var staticLayoutForRender = ignoreStaticLayout ? null : staticLayoutForSpec(spec, 'free', layoutFormat);
	var freeStaticCss = ignoreStaticLayout ? '' : buildStaticLayoutCss(spec, 'free', layoutFormat, cssScopeSelector);
	var freeStyleCss = [scopedCss, freeStaticCss, freeOverrideCss].filter(Boolean).join('\n');
	var palette = effectivePalette(spec);
	var shape = shapeOfFormat(format);
	var freeCreditText = photoCreditText(spec);
	var classes = ['fl-flyer', 'fl-free-flyer', 'pal-' + spec.palette, 'shape-' + shape, 'kind-' + format.kind];
	if (freeCreditText) classes.push('has-credit');
	if (staticLayoutForRender) classes.push('fl-static-layout');
	var linkedFreeHtml = applyFreeElementLinkOverlays(cleanHtml, spec, staticLayoutForRender);
	var freeRootClasses = 'fl-free-root' + (freeFit ? ' fl-free-fit-root' : '');
	var freeRootAttrs = '';
	var freeFitBoxStyle = '';
	if (freeFit) {
		var fitWidth = freeFit.sourceFormat.w;
		var fitHeight = freeFit.sourceDesignHeight || freeFit.sourceFormat.h;
		var fitCenterOffsetY = freeFit.centerOffsetY || 0;
		freeFitBoxStyle = 'width:' + fitWidth + 'px;height:' + fitHeight + 'px;--u:' + (fitWidth / 100).toFixed(3) + 'px;--w:' + fitWidth + 'px;--h:' + freeFit.sourceFormat.h + 'px;' +
			'left:calc(50% - ' + (fitWidth / 2) + 'px);top:calc(50% - ' + (fitHeight / 2 + fitCenterOffsetY) + 'px);right:auto;bottom:auto;transform:scale(' + freeFit.scale + ');';
		freeRootAttrs = ' data-fl-fit-scale="' + freeFit.scale + '" data-fl-source-width="' + fitWidth + '" data-fl-source-height="' + freeFit.sourceFormat.h + '"' +
			' style="' + freeFitBoxStyle + '"';
	}
	var html = '<div class="' + classes.join(' ') + '" data-fl-scope="' + escAttr(cssScopeToken) + '" style="' + flyerFrameStyle(palette, format) + '">';
	if (freeStyleCss) html += '<style>' + freeStyleCss.replace(/</g, '\\3c ') + '</style>';
	html += '<div class="' + freeRootClasses + '"' + freeRootAttrs + '>' + linkedFreeHtml + '</div>';
	if (freeCreditText) html += '<span class="fl-free-credit">' + esc(freeCreditText) + '</span>';
	html += '</div>';
	return html;
}
function renderFlyerHtml(spec, format, options) {
	return renderFreeFlyerHtml(spec, format, options);
}
var FLYER_LINK_VOID_TAGS = { img: 1, br: 1, hr: 1, input: 1, svg: 1, path: 1, circle: 1, rect: 1, ellipse: 1, line: 1, polyline: 1, polygon: 1 };
function createElementLinkOverlay(doc, url, sourceId, cover) {
	var overlay = doc.createElement('a');
	overlay.setAttribute('class', 'fl-el-link-overlay' + (cover ? ' fl-el-link-cover' : ' fl-el-link-sibling'));
	overlay.setAttribute('href', url);
	overlay.setAttribute('target', '_blank');
	overlay.setAttribute('rel', 'noopener');
	overlay.setAttribute('aria-label', 'Open link');
	overlay.setAttribute('data-fl-link-source', sourceId);
	return overlay;
}
function applyFreeElementLinkOverlays(cleanHtml, spec, staticLayout) {
	if (!cleanHtml || !spec || !spec.freeOverrides || !staticLayout || typeof DOMParser === 'undefined') return cleanHtml;
	var overrides = normalizeFreeOverrides(spec.freeOverrides, spec);
	var links = [];
	Object.keys(overrides).forEach(function (elementId) {
		if (overrides[elementId] && overrides[elementId].url) links.push({ id: elementId, url: overrides[elementId].url });
	});
	if (!links.length) return cleanHtml;
	try {
		var doc = new DOMParser().parseFromString('<div id="fl-free-link-root">' + cleanHtml + '</div>', 'text/html');
		var root = doc.getElementById('fl-free-link-root');
		if (!root) return cleanHtml;
		links.forEach(function (link) {
			var layoutEntry = staticLayout.elements && staticLayout.elements[link.id];
			var nodes = root.querySelectorAll('[data-fl-element-id]');
			for (var i = 0; i < nodes.length; i++) {
				var node = nodes[i];
				if (node.getAttribute('data-fl-element-id') !== link.id) continue;
				var tagName = String(node.tagName || '').toLowerCase();
				if (tagName === 'a') {
					node.setAttribute('href', link.url);
					node.setAttribute('target', '_blank');
					node.setAttribute('rel', 'noopener');
					continue;
				}
				if (!layoutEntry || node.namespaceURI === 'http://www.w3.org/2000/svg') continue;
				if (FLYER_LINK_VOID_TAGS[tagName]) {
					var siblingOverlay = createElementLinkOverlay(doc, link.url, link.id, false);
					siblingOverlay.setAttribute('style', 'position:absolute;left:calc(var(--u) * ' + layoutEntry.xU + ');top:calc(var(--u) * ' + layoutEntry.yU + ');width:calc(var(--u) * ' + layoutEntry.widthU + ');height:calc(var(--u) * ' + layoutEntry.heightU + ');');
					if (node.parentNode) node.parentNode.insertBefore(siblingOverlay, node.nextSibling);
					continue;
				}
				if (node.classList) node.classList.add('fl-has-element-link');
				node.appendChild(createElementLinkOverlay(doc, link.url, link.id, true));
			}
		});
		return root.innerHTML || cleanHtml;
	} catch (e) { return cleanHtml; }
}
/* ══ Export (local PDF, online PDF link, HTML, PNG, clipboard) ══ */
function buildExportCss(format) {
	return buildDocumentExportCss([{ format: format }]);
}
function buildDocumentExportCss(pageEntries) {
	var entries = Array.isArray(pageEntries) ? pageEntries.filter(function (entry) { return !!entry && !!entry.format; }) : [];
	var css = '* { box-sizing: border-box; }';
	css += ' * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }';
	css += ' html, body { margin: 0; padding: 0; }';
	css += ' .fl-export-frame { position: relative; overflow: hidden; background: #ffffff; break-inside: avoid; page-break-inside: avoid; }';
	css += ' .fl-export-frame .fl-flyer { width: 100% !important; height: 100% !important; }';
	entries.forEach(function (entry, index) {
		var format = entry.format;
		var isPrint = format.kind === 'print';
		var pageSize = isPrint ? format.pageSize : (format.w + 'px ' + format.h + 'px');
		var pageWidth = isPrint ? (format.pw + 'mm') : (format.w + 'px');
		var pageHeight = isPrint ? (format.ph + 'mm') : (format.h + 'px');
		css += ' @page fl-export-page-' + index + ' { size: ' + pageSize + '; margin: 0; }';
		css += ' .fl-export-page-' + index + ' { page: fl-export-page-' + index + '; width: ' + pageWidth + '; height: ' + pageHeight + '; break-after: page; page-break-after: always; }';
	});
	css += ' .fl-export-page:last-child { break-after: auto; page-break-after: auto; }';
	css += ' @media screen { body { background: #e2e8f0; padding: 24px 12px; display: flex; flex-direction: column; align-items: center; gap: 14px; } .fl-export-frame { flex: 0 0 auto; margin: 0 auto; box-shadow: 0 12px 40px rgba(15,23,42,.25); } }';
	/* Mobile-friendly screen view: every page frame fits the viewport width and the
	   whole flyer scales proportionally from its --u layout, so A4 text stays
	   directly readable on a 390 px phone without zoom or horizontal scrolling.
	   Print keeps the exact named @page rules unchanged. */
	css += ' @supports (transform: scale(tan(atan2(100cqw, 1px)))) { @media screen {';
	css += ' body { padding: 16px 8px; gap: 12px; }';
	entries.forEach(function (entry, index) {
		var format = entry.format;
		css += ' .fl-export-page-' + index + ' { container-type: inline-size; width: min(100%, ' + format.w + 'px) !important; max-width: 100% !important; height: auto !important; aspect-ratio: ' + format.w + ' / ' + format.h + '; }';
		css += ' .fl-export-page-' + index + ' > .fl-flyer { position: absolute; top: 0; left: 0; width: ' + format.w + 'px !important; height: ' + format.h + 'px !important; transform-origin: top left; transform: scale(tan(atan2(100cqw, ' + format.w + 'px))); }';
	});
	css += ' } }';
	css += ' @media print { .fl-print-hint { display: none !important; } body { background: #ffffff !important; padding: 0 !important; display: block !important; } .fl-export-frame { margin: 0 !important; box-shadow: none !important; } }';
	return css;
}
function buildDocumentExportHtml(pageEntries, title, embeddedFontCss) {
	var entries = Array.isArray(pageEntries) ? pageEntries.filter(function (entry) { return !!entry && !!entry.flyer && !!entry.format; }) : [];
	if (!entries.length) return '';
	var hint = '<div class="fl-print-hint" style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.4;color:#334155;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:8px 14px;margin:0 12px 14px;text-align:center;">Print this page and choose "Save as PDF" - Margins: None, Background graphics: On. Links stay clickable in the PDF.' + (entries.length > 1 ? ' Each page keeps its own target format and orientation.' : '') + '</div>';
	var pagesHtml = entries.map(function (entry, index) {
		var exportSpec = entry.flyer;
		if (entry.imageOverrideUrl && exportSpec.image && exportSpec.image.url) {
			exportSpec = JSON.parse(JSON.stringify(exportSpec));
			exportSpec.image.url = entry.imageOverrideUrl;
		}
		var preferredSourceFormatId = entry.flyerFormat || (entry.page && entry.page.flyerFormat) || '';
		var exportFreeFit = freeDesignFormatFit(exportSpec, entry.format, preferredSourceFormatId);
		var pageCssScopeToken = 'page-' + (index + 1) + '-' + ((entry.page && entry.page.id) || 'flyer');
		var flyerHtml = renderFlyerHtml(exportSpec, entry.format, { freeFit: exportFreeFit, cssScopeToken: pageCssScopeToken });
		var pageClass = 'fl-export-frame fl-export-page fl-export-page-' + index + (index === entries.length - 1 ? ' fl-export-page-last' : '');
		return '<div class="' + pageClass + '" data-page-name="' + escAttr(entry.pageName || ('Page ' + (index + 1))) + '">' + flyerHtml + '</div>';
	}).join('');
	return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(title || 'Flyer') + '</title><style>' + (embeddedFontCss ? embeddedFontCss + '\n' : '') + FLYER_CSS + buildDocumentExportCss(entries) + '</style></head><body>' + hint + pagesHtml + '</body></html>';
}
function buildExportHtml(spec, format, imageOverrideUrl, embeddedFontCss) {
	return buildDocumentExportHtml([{ flyer: spec, format: format, imageOverrideUrl: imageOverrideUrl, pageName: '' }], spec && spec.headline ? spec.headline : 'Flyer', embeddedFontCss);
}
function documentExportEntries() {
	return (Array.isArray(DB.pages) ? DB.pages : []).filter(function (page) { return !!(page && page.flyer); }).map(function (page, index) {
		return { page: page, flyer: page.flyer, format: formatById(page.format), flyerFormat: page.flyerFormat || '', pageName: page.name || ('Page ' + (index + 1)), imageOverrideUrl: '' };
	});
}
function activeDocumentExportEntry(entries) {
	for (var i = 0; i < entries.length; i++) if (entries[i].page && entries[i].page.id === DB.activePageId) return entries[i];
	return entries[0] || null;
}
function prepareFontsForDocument(entries, callback) {
	var list = Array.isArray(entries) ? entries : [];
	if (!list.length) { callback(''); return; }
	var familyGroups = {};
	var familyOrder = [];
	list.forEach(function (entry) {
		if (!entry || !entry.flyer) return;
		collectFontRequestsForSpec(entry.flyer).forEach(function (request) {
			var familyKey = request.family.toLowerCase();
			var group = familyGroups[familyKey];
			if (!group) {
				group = { family: request.family, sampleTexts: [], seenSampleTexts: {} };
				familyGroups[familyKey] = group;
				familyOrder.push(familyKey);
			}
			if (!group.seenSampleTexts[request.sampleText]) {
				group.seenSampleTexts[request.sampleText] = true;
				group.sampleTexts.push(request.sampleText);
			}
		});
	});
	if (!familyOrder.length) { callback(''); return; }
	var cssChunks = new Array(familyOrder.length);
	var remainingFamilies = familyOrder.length;
	familyOrder.forEach(function (familyKey, familyIndex) {
		var group = familyGroups[familyKey];
		ensureGoogleFontFamilyLoaded(group.family, group.sampleTexts.join(' '), function (errorCode, selection) {
			if (!errorCode && selection && selection.files && selection.files.length) {
				cssChunks[familyIndex] = embeddedFontCssFromSelection(selection.files);
			}
			remainingFamilies--;
			if (remainingFamilies <= 0) callback(cssChunks.filter(Boolean).join('\n'));
		});
	});
}
function buildEmbedHtml(spec, format, imageOverrideUrl, embeddedFontCss) {
	var exportSpec = spec;
	if (imageOverrideUrl && spec.image && spec.image.url) {
		exportSpec = JSON.parse(JSON.stringify(spec));
		exportSpec.image.url = imageOverrideUrl;
	}
	var preferredSourceFormatId = (typeof DB !== 'undefined' && DB && DB.flyer === spec) ? (DB.flyerFormat || '') : '';
	var embedFreeFit = freeDesignFormatFit(exportSpec, format, preferredSourceFormatId);
	var embedScopeToken = 'embed-' + ((typeof DB !== 'undefined' && DB && DB.activePageId) || 'single');
	var flyerHtml = renderFlyerHtml(exportSpec, format, { freeFit: embedFreeFit, cssScopeToken: embedScopeToken });
	var styleCss = (embeddedFontCss ? embeddedFontCss + '\n' : '') + FLYER_CSS +
		'\n.fl-embed { position: relative; overflow: hidden; width: ' + format.w + 'px; height: ' + format.h + 'px; }' +
		'\n.fl-embed > .fl-flyer { margin: 0; }' +
		/* In a modern browser the embed fills its parent width (up to its natural
		   size) and scales the whole --u flyer, so A4 stays phone-readable. */
		'\n@supports (transform: scale(tan(atan2(100cqw, 1px)))) { .fl-embed { container-type: inline-size; width: 100%; max-width: ' + format.w + 'px; height: auto; aspect-ratio: ' + format.w + ' / ' + format.h + '; } .fl-embed > .fl-flyer { position: absolute; top: 0; left: 0; width: ' + format.w + 'px !important; height: ' + format.h + 'px !important; transform-origin: top left; transform: scale(tan(atan2(100cqw, ' + format.w + 'px))); } }';
	return '<div class="fl-embed" data-fl-embed="' + escAttr(format.id) + '" style="position:relative;overflow:hidden;">' +
		'<style>' + styleCss.replace(/</g, '\\3c ') + '</style>' +
		flyerHtml + '</div>';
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
function imageHostFromUrl(url) {
	try { return new URL(String(url || '')).host || ''; } catch (e) { return ''; }
}
function imageFetchFailureText(errorCode, result, url) {
	var host = imageHostFromUrl(url) || 'the image host';
	if (errorCode === 'blocked_host') return host + ' is blocked by CMS file fetch - add it to Allowed File Fetch Hosts or turn on Allow All File Fetch Hosts';
	if (errorCode === 'network') {
		var detail = result && result.detail ? String(result.detail).replace(/\s+/g, ' ').slice(0, 120) : '';
		return 'the CMS could not download ' + host + ' (missing CORS or network' + (detail ? ': ' + detail : '') + ') - enable Auto-mirror CORS-blocked files or upload the photo';
	}
	if (errorCode === 'too_large') return host + ' image is larger than the export fetch limit';
	if (errorCode === 'not_configured') return 'CMS file download is not enabled - turn on Enable Large-file Download';
	if (errorCode === 'http_error') return host + ' returned HTTP ' + ((result && result.status) || 'error');
	if (errorCode === 'timeout') return 'downloading ' + host + ' timed out';
	if (errorCode === 'invalid_url') return 'the image URL is not a supported http(s) URL';
	if (errorCode === 'empty_image') return host + ' returned an empty image';
	if (errorCode === 'encode_failed') return 'the image bytes from ' + host + ' could not be encoded';
	return host + ' could not be downloaded' + (errorCode ? ' (' + errorCode + ')' : '');
}
function externalImageFailureNotice(failures) {
	var list = Array.isArray(failures) ? failures.filter(function (item) { return !!item; }) : [];
	if (!list.length) return '';
	var first = list[0];
	var host = imageHostFromUrl(first.url) || 'external image host';
	var reason = first.reason || imageFetchFailureText(first.error, first.detail, first.url);
	var more = list.length > 1 ? ' (+' + (list.length - 1) + ' more)' : '';
	return list.length + ' photo' + (list.length === 1 ? '' : 's') + ' could not be embedded: ' + host + more + ' - ' + reason + '.';
}
function resolveImageDataUrlDetailed(url, callback) {
	var rawUrl = String(url || '').trim();
	if (!rawUrl) { callback({ dataUrl: '', error: 'invalid_url', url: '' }); return; }
	if (/^data:image\//i.test(rawUrl)) { callback({ dataUrl: rawUrl, mime: 'data' }); return; }
	if (_imageDataCache[rawUrl]) { callback({ dataUrl: _imageDataCache[rawUrl] }); return; }
	if (typeof tool === 'undefined' || !tool || typeof tool.requestFileBinary !== 'function' || !/^https?:\/\//i.test(rawUrl)) {
		callback({ dataUrl: '', error: /^https?:\/\//i.test(rawUrl) ? 'not_configured' : 'invalid_url', url: rawUrl });
		return;
	}
	var finished = false;
	function finish(result) {
		if (finished) return;
		finished = true;
		callback(result);
	}
	function requestWithLimit(maxBytes, allowRetry) {
		requestBinaryThroughCms(rawUrl, maxBytes, EXPORT_IMAGE_FETCH_TIMEOUT_MS, '', function (errorCode, result) {
			if (!errorCode && result && result.status >= 400) errorCode = 'http_error';
			if (errorCode === 'too_large' && allowRetry && maxBytes < EXPORT_IMAGE_RETRY_MAX_BYTES) {
				requestWithLimit(EXPORT_IMAGE_RETRY_MAX_BYTES, false);
				return;
			}
			if (errorCode || !result) {
				finish({ dataUrl: '', error: errorCode || 'network', detail: result || null, url: rawUrl });
				return;
			}
			try {
				var bytes = binaryBytesToUint8(result);
				if (!bytes || !bytes.length) { finish({ dataUrl: '', error: 'empty_image', detail: result, url: rawUrl }); return; }
				var mime = mimeFromBinaryResult(result, rawUrl);
				var dataUrl = bytesToDataUrl(bytes, mime);
				_imageDataCache[rawUrl] = dataUrl;
				finish({ dataUrl: dataUrl, mime: mime, bytes: bytes });
			} catch (e) {
				finish({ dataUrl: '', error: 'encode_failed', detail: result, url: rawUrl });
			}
		});
	}
	requestWithLimit(EXPORT_IMAGE_MAX_BYTES, true);
}
function resolveImageDataUrl(url, callback) {
	resolveImageDataUrlDetailed(url, function (result) {
		callback(result && result.dataUrl ? result.dataUrl : '');
	});
}
function bytesToDataUrl(bytes, mime) {
	var binary = '';
	var chunkSize = 0x8000;
	for (var i = 0; i < bytes.length; i += chunkSize) {
		binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
	}
	return 'data:' + (mime || 'image/jpeg') + ';base64,' + btoa(binary);
}
function dataUrlToBytes(dataUrl) {
	var raw = String(dataUrl || '');
	var commaIndex = raw.indexOf(',');
	if (commaIndex < 0) return new Uint8Array(0);
	var header = raw.slice(0, commaIndex);
	var payload = raw.slice(commaIndex + 1);
	if (/;base64/i.test(header)) {
		try {
			var binary = atob(payload);
			var bytes = new Uint8Array(binary.length);
			for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
			return bytes;
		} catch (e) { return new Uint8Array(0); }
	}
	try {
		var decoded = decodeURIComponent(payload);
		var decodedBytes = new Uint8Array(decoded.length);
		for (var j = 0; j < decoded.length; j++) decodedBytes[j] = decoded.charCodeAt(j) & 255;
		return decodedBytes;
	} catch (e2) { return new Uint8Array(0); }
}

/* ══ Google Fonts loader: CMS relay, text subsets, preview FontFace and embedded exports ══ */
var _googleFontCssCache = {};
var _googleFontCssPending = {};
var _googleFontFamilyRecords = {};
var _googleFontFileCache = {};
var _googleFontFilePending = {};
var _googleFontFaceCache = {};
var FONT_TEXT_SKIP_KEYS = {
	url: 1, src: 1, image: 1, thumbnail: 1, logo: 1, credit: 1, creditUrl: 1, sourceUrl: 1, reference: 1, referenceTemplate: 1,
	freeDesign: 1, freeCss: 1, freeHtml: 1, caption: 1, hashtags: 1, summary: 1, suggestions: 1, overrides: 1, design: 1,
	type: 1, style: 1, align: 1, size: 1, layout: 1, template: 1, palette: 1, accent: 1, format: 1, id: 1, key: 1, icon: 1,
	history: 1, alternatives: 1, savedVersions: 1, savedImages: 1, localMemory: 1
};
function googleFontCacheHash(value) {
	var hash = 2166136261;
	var text = String(value || '');
	for (var i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	return (hash >>> 0).toString(36);
}
function googleFontCodePointsFromText(text) {
	var codes = [];
	var value = String(text || '');
	for (var index = 0; index < value.length; index++) {
		var code = value.codePointAt ? value.codePointAt(index) : value.charCodeAt(index);
		if (value.codePointAt && code > 0xFFFF) index++;
		if (code === undefined || isNaN(code) || code < 32 || code === 127) continue;
		codes.push(code);
	}
	return codes;
}
function googleFontCharacterSample(rawText) {
	var requiredSeen = {};
	var requiredCodes = [];
	googleFontCodePointsFromText(rawText).forEach(function (code) {
		if (!requiredSeen[code]) { requiredSeen[code] = true; requiredCodes.push(code); }
	});
	requiredCodes.sort(function (a, b) { return a - b; });
	requiredCodes = requiredCodes.slice(0, GOOGLE_FONT_MAX_ACTUAL_CHARACTERS);
	var allSeen = {};
	var allCodes = [];
	function addCodes(codes) {
		codes.forEach(function (code) {
			if (!allSeen[code]) { allSeen[code] = true; allCodes.push(code); }
		});
	}
	addCodes(googleFontCodePointsFromText(GOOGLE_FONT_BASE_CHARACTERS));
	addCodes(requiredCodes);
	allCodes.sort(function (a, b) { return a - b; });
	var sample = '';
	allCodes.forEach(function (code) {
		if (code > 0xFFFF) {
			var offset = code - 0x10000;
			sample += String.fromCharCode(0xD800 + (offset >> 10), 0xDC00 + (offset & 0x3FF));
		} else {
			sample += String.fromCharCode(code);
		}
	});
	return sample;
}
function googleFontCodePointSet(text) {
	var set = {};
	googleFontCodePointsFromText(text).forEach(function (code) { set[code] = true; });
	return set;
}
function googleFontSampleCovered(loadedCodeSet, sampleText) {
	var neededCodes = googleFontCodePointsFromText(sampleText);
	for (var index = 0; index < neededCodes.length; index++) {
		if (!loadedCodeSet || !loadedCodeSet[neededCodes[index]]) return false;
	}
	return true;
}
function collectFontTextStrings(value, key, out) {
	if (value === undefined || value === null) return;
	if (typeof value === 'string') {
		if (key && FONT_TEXT_SKIP_KEYS[key]) return;
		if (out.length < 100) out.push(value);
		return;
	}
	if (Array.isArray(value)) {
		for (var i = 0; i < value.length; i++) collectFontTextStrings(value[i], key, out);
		return;
	}
	if (typeof value === 'object') {
		Object.keys(value).forEach(function (childKey) { collectFontTextStrings(value[childKey], childKey, out); });
	}
}
function freeDesignTextContent(freeDesign) {
	var html = freeDesign && freeDesign.html ? String(freeDesign.html) : '';
	if (!html) return '';
	if (typeof DOMParser === 'undefined') return html.replace(/<[^>]*>/g, ' ');
	try {
		var parsed = new DOMParser().parseFromString('<div id="fl-font-sample-root">' + html + '</div>', 'text/html');
		var root = parsed ? parsed.getElementById('fl-font-sample-root') : null;
		return root ? (root.textContent || '') : '';
	} catch (e) { return html.replace(/<[^>]*>/g, ' '); }
}
function flyerFontTextSample(spec) {
	if (!spec) return '';
	var textParts = [];
	collectFontTextStrings(spec, '', textParts);
	if (spec.freeDesign) textParts.push(freeDesignTextContent(spec.freeDesign));
	return textParts.join(' ');
}
function splitFontFamilyList(value) {
	var parts = [];
	var current = '';
	var quote = '';
	var text = String(value || '');
	for (var index = 0; index < text.length; index++) {
		var character = text.charAt(index);
		if (quote) {
			current += character;
			if (character === quote && text.charAt(index - 1) !== '\\') quote = '';
			continue;
		}
		if (character === '"' || character === "'") { quote = character; current += character; continue; }
		if (character === ',') { if (current.trim()) parts.push(current.trim()); current = ''; continue; }
		current += character;
	}
	if (current.trim()) parts.push(current.trim());
	return parts;
}
function stripFontFamilyQuotes(token) {
	var value = String(token || '').trim();
	if (value.length >= 2 && ((value.charAt(0) === '"' && value.charAt(value.length - 1) === '"') || (value.charAt(0) === "'" && value.charAt(value.length - 1) === "'"))) {
		value = value.slice(1, -1);
	}
	return value.trim();
}
function googleFontFamiliesFromFontFamilyValue(value) {
	var families = [];
	splitFontFamilyList(value).forEach(function (part) {
		var token = stripFontFamilyQuotes(String(part || '').replace(/!important/gi, '').trim());
		if (!token) return;
		if (/^var\(/i.test(token) || /^(inherit|initial|unset|revert|revert-layer)$/i.test(token)) return;
		var normalizedFamily = normalizeGoogleFontFamilyName(token);
		if (normalizedFamily) families.push(normalizedFamily);
	});
	return families;
}
function googleFontFamiliesFromFontShorthandValue(value) {
	var families = [];
	var text = String(value || '').replace(/!important/gi, '').trim();
	var quotedPattern = /['"]([^'"]+)['"]/g;
	var match;
	var sawQuoted = false;
	while ((match = quotedPattern.exec(text))) {
		sawQuoted = true;
		var quotedFamily = normalizeGoogleFontFamilyName(match[1]);
		if (quotedFamily) families.push(quotedFamily);
	}
	if (sawQuoted) return families;
	splitFontFamilyList(text).forEach(function (part) {
		var tokens = part.trim().split(/\s+/);
		var familyStart = 0;
		for (var index = 0; index < tokens.length; index++) {
			var token = tokens[index];
			if (/^[\d.]+(?:u|px|pt|em|rem|%|vw|vh)(?:\/[\d.]+(?:u|px|pt|em|rem|%|vw|vh)?)?$/i.test(token) ||
				/^(italic|oblique|normal|bold|bolder|lighter|\d{3})$/i.test(token)) {
				familyStart = index + 1;
			}
		}
		if (familyStart < tokens.length) {
			var family = normalizeGoogleFontFamilyName(stripFontFamilyQuotes(tokens.slice(familyStart).join(' ')));
			if (family) families.push(family);
		}
	});
	return families;
}
function googleFontFamiliesFromCssText(cssText) {
	var families = [];
	var pattern = /(?:^|[;{])\s*(font-family|font)\s*:\s*([^;{}]+)/gi;
	var match;
	while ((match = pattern.exec(String(cssText || '')))) {
		var propertyName = match[1].toLowerCase();
		var found = propertyName === 'font'
			? googleFontFamiliesFromFontShorthandValue(match[2])
			: googleFontFamiliesFromFontFamilyValue(match[2]);
		found.forEach(function (family) { if (families.indexOf(family) === -1) families.push(family); });
	}
	return families;
}
function googleFontFamiliesFromFreeDesign(freeDesign) {
	var families = [];
	function addFamily(family) { if (family && families.indexOf(family) === -1) families.push(family); }
	googleFontFamiliesFromCssText(freeDesign && freeDesign.css ? freeDesign.css : '').forEach(addFamily);
	var html = freeDesign && freeDesign.html ? String(freeDesign.html) : '';
	if (html && typeof DOMParser !== 'undefined') {
		try {
			var parsed = new DOMParser().parseFromString('<div id="fl-font-style-root">' + html + '</div>', 'text/html');
			var root = parsed ? parsed.getElementById('fl-font-style-root') : null;
			if (root) {
				Array.prototype.slice.call(root.querySelectorAll('[style]')).forEach(function (node) {
					googleFontFamiliesFromCssText(node.getAttribute('style') || '').forEach(addFamily);
				});
			}
		} catch (e) {}
	}
	return families;
}
function collectFontRequestsForSpec(spec) {
	var requests = [];
	var seenFamilies = {};
	var sampleText = flyerFontTextSample(spec);
	function addFamily(rawFamily) {
		var family = normalizeGoogleFontFamilyName(rawFamily);
		if (!family) return;
		var key = family.toLowerCase();
		if (seenFamilies[key]) return;
		seenFamilies[key] = true;
		requests.push({ family: family, sampleText: sampleText });
	}
	if (spec && spec.freeDesign && spec.freeDesign.html) {
		googleFontFamiliesFromFreeDesign(spec.freeDesign).forEach(addFamily);
	}
	return requests;
}
function googleFontBuildCssUrl(family, sampleText, includeText) {
	var familyParam = encodeURIComponent(family).replace(/%20/g, '+');
	var url = GOOGLE_FONTS_CSS_ENDPOINT + '?family=' + familyParam + ':' + GOOGLE_FONT_CSS_WEIGHTS;
	if (includeText) url += '&text=' + encodeURIComponent(sampleText);
	return url + '&display=swap';
}
function parseGoogleFontCss(cssText) {
	var blocks = [];
	var regex = /@font-face\s*\{([^}]*)\}/gi;
	var match;
	var text = String(cssText || '');
	while ((match = regex.exec(text))) {
		var body = match[1];
		var familyMatch = body.match(/font-family\s*:\s*['"]?([^'";]+)['"]?/i);
		var urlMatch = body.match(/url\(\s*['"]?([^'")]+)['"]?\s*\)/i);
		if (!familyMatch || !urlMatch) continue;
		var sourceUrl = String(urlMatch[1] || '').trim();
		if (!/^https:\/\/fonts\.gstatic\.com\//i.test(sourceUrl)) continue;
		var styleMatch = body.match(/font-style\s*:\s*([^;]+)/i);
		var weightMatch = body.match(/font-weight\s*:\s*([^;]+)/i);
		var formatMatch = body.match(/format\(\s*['"]?([^'")]+)['"]?\s*\)/i);
		var rangeMatch = body.match(/unicode-range\s*:\s*([^;]+)/i);
		var weightText = String(weightMatch ? weightMatch[1] : '400').trim();
		var weightNumbers = weightText.match(/\d+/g) || ['400'];
		var weightMin = parseInt(weightNumbers[0], 10);
		var weightMax = parseInt(weightNumbers[weightNumbers.length - 1], 10);
		if (isNaN(weightMin)) weightMin = 400;
		if (isNaN(weightMax)) weightMax = weightMin;
		var formatName = String(formatMatch ? formatMatch[1] : 'woff2').trim().toLowerCase();
		if (['woff2', 'woff', 'truetype', 'opentype'].indexOf(formatName) === -1) formatName = 'woff2';
		var unicodeRange = String(rangeMatch ? rangeMatch[1] : '').trim().replace(/[^0-9A-Fa-fUu+\-,? ]/g, ' ').replace(/\s+/g, ' ');
		blocks.push({
			family: String(familyMatch[1]).trim(),
			style: String(styleMatch ? styleMatch[1] : 'normal').trim() || 'normal',
			weightMin: weightMin,
			weightMax: weightMax,
			url: sourceUrl,
			format: formatName,
			unicodeRange: unicodeRange
		});
	}
	return blocks;
}
function googleFontUnicodeRanges(value) {
	var ranges = [];
	String(value || '').split(',').forEach(function (part) {
		var token = part.trim().replace(/^U\+/i, '');
		if (!token) return;
		var dashIndex = token.indexOf('-');
		var startToken = dashIndex > -1 ? token.slice(0, dashIndex) : token;
		var endToken = dashIndex > -1 ? token.slice(dashIndex + 1) : token;
		var start = parseInt(startToken.replace(/\?/g, '0'), 16);
		var end = parseInt(endToken.replace(/\?/g, 'F'), 16);
		if (!isNaN(start) && !isNaN(end) && end >= start) ranges.push([start, end]);
	});
	return ranges;
}
function googleFontUnicodeRangeScore(rangeText, codePointSet) {
	if (!rangeText) return 1;
	var ranges = googleFontUnicodeRanges(rangeText);
	if (!ranges.length) return 1;
	var score = 0;
	Object.keys(codePointSet).forEach(function (key) {
		var code = parseInt(key, 10);
		for (var index = 0; index < ranges.length; index++) {
			if (code >= ranges[index][0] && code <= ranges[index][1]) { score++; break; }
		}
	});
	return score;
}
function selectGoogleFontFiles(blocks, family, sampleText) {
	var codePointSet = googleFontCodePointSet(sampleText);
	var groupsByUrl = {};
	var groupOrder = [];
	(blocks || []).forEach(function (block) {
		if (block.family && family && block.family.toLowerCase() !== String(family).toLowerCase()) return;
		var score = googleFontUnicodeRangeScore(block.unicodeRange, codePointSet);
		if (block.unicodeRange && score === 0) return;
		var group = groupsByUrl[block.url];
		if (!group) {
			group = {
				family: family || block.family, url: block.url, style: block.style, format: block.format,
				weightMin: block.weightMin, weightMax: block.weightMax, unicodeRanges: [], score: score
			};
			groupsByUrl[block.url] = group;
			groupOrder.push(block.url);
		} else {
			if (block.weightMin < group.weightMin) group.weightMin = block.weightMin;
			if (block.weightMax > group.weightMax) group.weightMax = block.weightMax;
			if (block.style) group.style = block.style;
			if (block.format) group.format = block.format;
			group.score += score;
		}
		if (block.unicodeRange && group.unicodeRanges.indexOf(block.unicodeRange) === -1) group.unicodeRanges.push(block.unicodeRange);
	});
	var files = groupOrder.map(function (url) {
		var group = groupsByUrl[url];
		return {
			family: group.family, url: group.url, style: group.style, format: group.format,
			weightRange: group.weightMin === group.weightMax ? String(group.weightMin) : group.weightMin + ' ' + group.weightMax,
			unicodeRange: group.unicodeRanges.join(', '),
			score: group.score
		};
	});
	files.sort(function (a, b) {
		if (b.score !== a.score) return b.score - a.score;
		return parseInt(a.weightRange, 10) - parseInt(b.weightRange, 10);
	});
	return files.slice(0, GOOGLE_FONT_MAX_FILES_PER_FAMILY).map(function (file) {
		return { family: file.family, url: file.url, style: file.style, format: file.format, weightRange: file.weightRange, unicodeRange: file.unicodeRange };
	});
}
function normalizeGoogleFontMimeType(contentType, formatName) {
	var mime = String(contentType || '').split(';')[0].trim().toLowerCase();
	if (/^font\/(woff2|woff|ttf|otf)$/.test(mime)) return mime;
	if (mime === 'application/font-woff2' || mime === 'application/x-font-woff2') return 'font/woff2';
	if (mime === 'application/font-woff' || mime === 'application/x-font-woff') return 'font/woff';
	if (formatName === 'woff2') return 'font/woff2';
	if (formatName === 'woff') return 'font/woff';
	if (formatName === 'opentype') return 'font/otf';
	return 'font/ttf';
}
function googleFontCssBlocksForUrl(url, callback) {
	if (_googleFontCssCache[url]) { callback(null, _googleFontCssCache[url]); return; }
	if (_googleFontCssPending[url]) { _googleFontCssPending[url].push(callback); return; }
	_googleFontCssPending[url] = [callback];
	requestBinaryThroughCms(url, GOOGLE_FONT_MAX_CSS_BYTES, 25000, 'google-font-css:' + googleFontCacheHash(url), function (errorCode, result) {
		var waiters = _googleFontCssPending[url] || [];
		delete _googleFontCssPending[url];
		var error = errorCode || '';
		if (!error && result && result.status && result.status >= 400) error = 'http_error';
		var blocks = null;
		if (!error) {
			var cssText = binaryResultText(result);
			blocks = parseGoogleFontCss(cssText);
			if (!blocks.length) error = 'no_font_faces';
		}
		if (!error) _googleFontCssCache[url] = blocks;
		waiters.forEach(function (waiter) { waiter(error || null, error ? null : blocks); });
	});
}
function fetchGoogleFontCss(family, sampleText, callback) {
	var primaryUrl = googleFontBuildCssUrl(family, sampleText, true);
	googleFontCssBlocksForUrl(primaryUrl, function (errorCode, blocks) {
		if (!errorCode) { callback(null, blocks); return; }
		if (primaryUrl.length > 1600 && (errorCode === 'http_error' || errorCode === 'no_font_faces')) {
			googleFontCssBlocksForUrl(googleFontBuildCssUrl(family, sampleText, false), callback);
			return;
		}
		callback(errorCode, null);
	});
}
function loadGoogleFontFile(url, formatName, callback) {
	if (_googleFontFileCache[url]) { callback(null, _googleFontFileCache[url]); return; }
	if (_googleFontFilePending[url]) { _googleFontFilePending[url].push(callback); return; }
	_googleFontFilePending[url] = [callback];
	requestBinaryThroughCms(url, GOOGLE_FONT_MAX_FILE_BYTES, 30000, 'google-font-file:' + googleFontCacheHash(url), function (errorCode, result) {
		var waiters = _googleFontFilePending[url] || [];
		delete _googleFontFilePending[url];
		var error = errorCode || '';
		if (!error && (!result || (result.status && result.status >= 400))) error = 'http_error';
		var bytes = null;
		if (!error) {
			bytes = binaryBytesToUint8(result);
			if (!bytes || !bytes.length) error = 'empty_font_file';
		}
		var entry = null;
		if (!error) {
			entry = {
				bytes: bytes,
				mime: normalizeGoogleFontMimeType(result && result.contentType, formatName),
				format: formatName || 'woff2'
			};
			_googleFontFileCache[url] = entry;
		}
		waiters.forEach(function (waiter) { waiter(error || null, entry); });
	});
}
function registerGoogleFontFace(family, file, entry, callback) {
	var cacheKey = String(family).toLowerCase() + '|' + file.url;
	if (_googleFontFaceCache[cacheKey]) { callback(null); return; }
	if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts || typeof document.fonts.add !== 'function') {
		callback(null);
		return;
	}
	var bytesCopy;
	try { bytesCopy = entry.bytes.slice(); } catch (e) { callback('font_copy_failed'); return; }
	var descriptors = { style: file.style || 'normal', weight: file.weightRange || '400', display: 'swap' };
	if (file.unicodeRange) descriptors.unicodeRange = file.unicodeRange;
	var face;
	try { face = new FontFace(family, bytesCopy.buffer, descriptors); } catch (e) { callback('font_face_failed'); return; }
	face.load().then(function (loadedFace) {
		try { document.fonts.add(loadedFace || face); } catch (e) {}
		_googleFontFaceCache[cacheKey] = true;
		callback(null);
	}, function () { callback('font_face_rejected'); });
}
function finishGoogleFontFamilyRecord(record, errorCode, blocks) {
	var requestedSample = record.loadingSample || record.pendingSample || '';
	var waiters = record.waiters || [];
	record.waiters = [];
	record.loading = false;
	record.loadingSample = '';
	if (errorCode) {
		record.error = errorCode;
		record.errorSample = record.combinedSampleText || requestedSample;
		record.pendingSample = '';
		waiters.forEach(function (waiter) { waiter.callback(errorCode, null); });
		return;
	}
	record.blocks = blocks || [];
	googleFontCodePointsFromText(requestedSample).forEach(function (code) { record.loadedCodes[code] = true; });
	record.error = '';
	record.errorSample = '';
	var deferredWaiters = [];
	waiters.forEach(function (waiter) {
		if (!googleFontSampleCovered(record.loadedCodes, waiter.sample)) { deferredWaiters.push(waiter); return; }
		var files = selectGoogleFontFiles(record.blocks, record.family, waiter.sample);
		waiter.callback(null, { family: record.family, files: files });
	});
	if (deferredWaiters.length) {
		record.loading = true;
		record.pendingSample = record.combinedSampleText || googleFontCharacterSample(deferredWaiters.map(function (waiter) { return waiter.sample; }).join(''));
		record.loadingSample = record.pendingSample;
		record.waiters = deferredWaiters;
		loadGoogleFontFamilyRecord(record);
		return;
	}
	record.pendingSample = '';
}
function loadGoogleFontFamilyRecord(record) {
	var requestedSample = record.loadingSample || record.pendingSample || '';
	fetchGoogleFontCss(record.family, requestedSample, function (cssError, blocks) {
		if (cssError) { finishGoogleFontFamilyRecord(record, cssError, null); return; }
		var files = selectGoogleFontFiles(blocks, record.family, requestedSample);
		if (!files.length) { finishGoogleFontFamilyRecord(record, 'no_font_glyphs', null); return; }
		var fileIndex = 0;
		function loadNextFile() {
			if (fileIndex >= files.length) { finishGoogleFontFamilyRecord(record, null, blocks); return; }
			var file = files[fileIndex++];
			loadGoogleFontFile(file.url, file.format, function (fileError, entry) {
				if (fileError) { finishGoogleFontFamilyRecord(record, fileError, null); return; }
				registerGoogleFontFace(record.family, file, entry, function (faceError) {
					if (faceError) { finishGoogleFontFamilyRecord(record, faceError, null); return; }
					loadNextFile();
				});
			});
		}
		loadNextFile();
	});
}
function ensureGoogleFontFamilyLoaded(family, sampleText, callback) {
	var normalizedFamily = normalizeGoogleFontFamilyName(family);
	if (!normalizedFamily) { callback('invalid_family', null); return; }
	var sample = googleFontCharacterSample(sampleText);
	var familyKey = normalizedFamily.toLowerCase();
	var record = _googleFontFamilyRecords[familyKey];
	if (!record) {
		record = {
			family: normalizedFamily, loadedCodes: {}, loading: false, pendingSample: '', loadingSample: '', combinedSampleText: sample,
			waiters: [], blocks: [], error: '', errorSample: ''
		};
		_googleFontFamilyRecords[familyKey] = record;
	} else {
		record.combinedSampleText = googleFontCharacterSample((record.combinedSampleText || '') + sample);
	}
	if (googleFontSampleCovered(record.loadedCodes, sample)) {
		callback(null, { family: record.family, files: selectGoogleFontFiles(record.blocks, record.family, sample) });
		return;
	}
	if (record.loading) {
		record.pendingSample = record.combinedSampleText;
		record.waiters.push({ sample: sample, callback: callback });
		return;
	}
	if (record.error && record.errorSample === record.combinedSampleText) { callback(record.error, null); return; }
	record.loading = true;
	record.pendingSample = record.combinedSampleText;
	record.loadingSample = record.combinedSampleText;
	record.error = '';
	record.errorSample = '';
	record.waiters = [{ sample: sample, callback: callback }];
	loadGoogleFontFamilyRecord(record);
}
function googleFontStatusForFamily(family, sampleText) {
	var normalizedFamily = normalizeGoogleFontFamilyName(family);
	if (!normalizedFamily) return { family: String(family || ''), status: 'invalid', error: 'invalid_family' };
	var record = _googleFontFamilyRecords[normalizedFamily.toLowerCase()];
	if (!record) return { family: normalizedFamily, status: 'idle', error: '' };
	if (record.loading) return { family: record.family, status: 'loading', error: '' };
	var sample = googleFontCharacterSample(sampleText);
	if (googleFontSampleCovered(record.loadedCodes, sample)) return { family: record.family, status: 'ready', error: '' };
	if (record.error) return { family: record.family, status: 'error', error: record.error };
	return { family: record.family, status: 'idle', error: '' };
}
function embeddedFontCssFromSelection(selection) {
	var cssParts = [];
	(selection || []).forEach(function (file) {
		var cached = _googleFontFileCache[file.url];
		if (!cached || !cached.bytes) return;
		var mime = cached.mime || normalizeGoogleFontMimeType('', file.format);
		var dataUrl = bytesToDataUrl(cached.bytes, mime);
		var formatName = file.format || 'woff2';
		var part = "@font-face { font-family: '" + String(file.family || '').replace(/'/g, '') + "'; font-style: " +
			(file.style || 'normal') + "; font-weight: " + (file.weightRange || '400') +
			"; font-display: block; src: url(" + dataUrl + ") format('" + formatName + "');";
		if (file.unicodeRange) part += ' unicode-range: ' + file.unicodeRange + ';';
		part += ' }';
		cssParts.push(part);
	});
	return cssParts.join('\n');
}
function pendingGoogleFontRequestsForSpec(spec) {
	return collectFontRequestsForSpec(spec).filter(function (request) {
		var state = googleFontStatusForFamily(request.family, request.sampleText);
		return state.status !== 'ready' && state.status !== 'error';
	});
}
function prepareFontsForSpec(spec, callback) {
	var requests = collectFontRequestsForSpec(spec);
	if (!requests.length) { callback({ css: '', missing: [] }); return; }
	var results = [];
	var finishedCount = 0;
	requests.forEach(function (request, requestIndex) {
		results[requestIndex] = { family: request.family, error: '', selection: null };
		ensureGoogleFontFamilyLoaded(request.family, request.sampleText, function (errorCode, selection) {
			results[requestIndex].error = errorCode || '';
			results[requestIndex].selection = selection || null;
			finishedCount++;
			if (finishedCount < requests.length) return;
			var cssParts = [];
			var missing = [];
			results.forEach(function (result) {
				var selectionFiles = result.selection && result.selection.files ? result.selection.files : [];
				var fontCss = result.error ? '' : embeddedFontCssFromSelection(selectionFiles);
				if (!fontCss) { missing.push({ family: result.family, error: result.error || 'no_font_files' }); return; }
				cssParts.push(fontCss);
			});
			callback({ css: cssParts.join('\n'), missing: missing });
		});
	});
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
function removeUnembeddedImages(images, warnings, src, failures, failureDetail) {
	images.forEach(function (img) {
		if (img.parentNode) img.parentNode.removeChild(img);
	});
	if (src && warnings.indexOf(src) === -1) warnings.push(src);
	if (src && Array.isArray(failures)) {
		failures.push({
			url: src,
			error: failureDetail && failureDetail.error ? failureDetail.error : 'network',
			reason: failureDetail && failureDetail.reason ? failureDetail.reason : '',
			detail: failureDetail && failureDetail.detail ? failureDetail.detail : null
		});
	}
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
	var failures = [];
	var index = 0;
	function finish() {
		var markup = '';
		var children = root.childNodes || [];
		for (var i = 0; i < children.length; i++) markup += serializeDomNodeToXml(children[i]);
		callback(null, { markup: markup, warnings: warnings, failures: failures });
	}
	function nextImage() {
		if (index >= sources.length) { finish(); return; }
		var entry = sources[index++];
		if (/^blob:/i.test(entry.src)) {
			removeUnembeddedImages(entry.images, warnings, entry.src, failures, { error: 'blob_url', reason: 'local blob image cannot be embedded' });
			nextImage();
			return;
		}
		resolveImageDataUrlDetailed(entry.src, function (resolution) {
			if (resolution && resolution.dataUrl) {
				entry.images.forEach(function (img) { img.setAttribute('src', resolution.dataUrl); });
			} else {
				removeUnembeddedImages(entry.images, warnings, entry.src, failures, {
					error: resolution && resolution.error ? resolution.error : 'network',
					reason: imageFetchFailureText(resolution && resolution.error, resolution && resolution.detail, (resolution && resolution.url) || entry.src),
					detail: resolution && resolution.detail ? resolution.detail : null
				});
			}
			nextImage();
		});
	}
	nextImage();
}
function buildFlyerSvgForPng(spec, format, callback, suppliedFontCss) {
	function buildWithFontCss(embeddedFontCss) {
		var flyerHtml = '';
		var pngPreferredSourceFormatId = (typeof DB !== 'undefined' && DB && DB.flyer === spec) ? (DB.flyerFormat || '') : '';
		var pngFreeFit = freeDesignFormatFit(spec, format, pngPreferredSourceFormatId);
		var pngScopeToken = 'png-' + ((typeof DB !== 'undefined' && DB && DB.activePageId) || 'single');
		try { flyerHtml = renderFlyerHtml(spec, format, { freeFit: pngFreeFit, cssScopeToken: pngScopeToken }); } catch (e) { callback('the flyer could not be rendered'); return; }
		prepareFlyerSvgMarkup(flyerHtml, function (err, prepared) {
			if (err || !prepared) { callback(err || 'the flyer could not be prepared'); return; }
			var svgStyleText = (embeddedFontCss ? embeddedFontCss + '\n' : '') + FLYER_CSS;
			var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + format.w + '" height="' + format.h + '" viewBox="0 0 ' + format.w + ' ' + format.h + '">' +
				'<foreignObject x="0" y="0" width="' + format.w + '" height="' + format.h + '">' +
				'<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + format.w + 'px;height:' + format.h + 'px;margin:0;padding:0;">' +
				'<style>' + xmlSafeText(svgStyleText) + '</style>' +
				prepared.markup +
				'</div></foreignObject></svg>';
			callback(null, { svg: svg, warnings: prepared.warnings, failures: prepared.failures || [] });
		});
	}
	if (typeof suppliedFontCss === 'string') { buildWithFontCss(suppliedFontCss); return; }
	prepareFontsForSpec(spec, function (fontPreparation) {
		buildWithFontCss(fontPreparation && fontPreparation.css ? fontPreparation.css : '');
	});
}
var PDF_RASTER_SCALE = 2;
var PDF_JPEG_QUALITY = 0.9;
function pdfNumberText(value) {
	var rounded = Math.round((Number(value) || 0) * 1000) / 1000;
	if (!isFinite(rounded)) return '0';
	return String(rounded);
}
function pdfLiteralString(value) {
	var raw = String(value === undefined || value === null ? '' : value);
	var out = '(';
	for (var i = 0; i < raw.length; i++) {
		var code = raw.charCodeAt(i);
		if (code === 0x5c) out += '\\\\';
		else if (code === 0x28) out += '\\(';
		else if (code === 0x29) out += '\\)';
		else if (code === 0x0a) out += '\\n';
		else if (code === 0x0d) out += '\\r';
		else if (code === 0x09) out += '\\t';
		else if (code < 32 || code > 126) {
			if (code <= 255) out += '\\' + ('00' + code.toString(8)).slice(-3);
			else out += '?';
		} else out += raw.charAt(i);
	}
	return out + ')';
}
function pdfUnicodeHexString(value) {
	var raw = String(value === undefined || value === null ? '' : value);
	var hex = 'FEFF';
	for (var i = 0; i < raw.length; i++) hex += ('0000' + raw.charCodeAt(i).toString(16).toUpperCase()).slice(-4);
	return '<' + hex + '>';
}
function pdfAsciiBytes(text) {
	var raw = String(text === undefined || text === null ? '' : text);
	var bytes = new Uint8Array(raw.length);
	for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i) & 255;
	return bytes;
}
function pdfLinkRectOnPage(link, pageRecord) {
	var cssWidth = Math.max(1, Number(pageRecord.cssWidth) || Number(pageRecord.formatWidth) || Number(pageRecord.pixelWidth) || 1);
	var cssHeight = Math.max(1, Number(pageRecord.cssHeight) || Number(pageRecord.formatHeight) || Number(pageRecord.pixelHeight) || 1);
	var rawX = Number(link.x) || 0;
	var rawY = Number(link.y) || 0;
	var rawRight = rawX + Math.max(0, Number(link.width) || 0);
	var rawBottom = rawY + Math.max(0, Number(link.height) || 0);
	var x1 = Math.max(0, Math.min(cssWidth, rawX));
	var y1 = Math.max(0, Math.min(cssHeight, rawY));
	var x2 = Math.max(x1, Math.min(cssWidth, rawRight));
	var y2 = Math.max(y1, Math.min(cssHeight, rawBottom));
	var pointWidth = Number(pageRecord.pointWidth) || (cssWidth * 0.75);
	var pointHeight = Number(pageRecord.pointHeight) || (cssHeight * 0.75);
	return [
		x1 / cssWidth * pointWidth,
		pointHeight - (y2 / cssHeight * pointHeight),
		x2 / cssWidth * pointWidth,
		pointHeight - (y1 / cssHeight * pointHeight)
	];
}
function buildPdfDocumentFromPageImages(pageRecords, title) {
	var records = Array.isArray(pageRecords) ? pageRecords.filter(function (record) { return !!(record && record.jpegBytes && record.jpegBytes.length); }) : [];
	if (!records.length) return null;
	var catalogObjectId = 1;
	var pagesObjectId = 2;
	var infoObjectId = 3;
	var nextObjectId = 4;
	var pageAllocations = records.map(function (record) {
		var pageId = nextObjectId++;
		var contentId = nextObjectId++;
		var imageId = nextObjectId++;
		var annotations = (Array.isArray(record.links) ? record.links : []).filter(function (link) { return !!(link && link.url); }).map(function (link) {
			return { id: nextObjectId++, link: link };
		});
		return { record: record, pageId: pageId, contentId: contentId, imageId: imageId, annotations: annotations };
	});
	var objectPartsById = new Array(nextObjectId);
	function setObject(objectId, parts) { objectPartsById[objectId] = parts; }
	setObject(catalogObjectId, ['<< /Type /Catalog /Pages ' + pagesObjectId + ' 0 R >>']);
	setObject(pagesObjectId, ['<< /Type /Pages /Kids [' + pageAllocations.map(function (allocation) { return allocation.pageId + ' 0 R'; }).join(' ') + '] /Count ' + pageAllocations.length + ' >>']);
	setObject(infoObjectId, ['<< /Title ' + pdfUnicodeHexString(title || 'Flyer') + ' /Creator ' + pdfLiteralString('AI Flyer Builder') + ' /Producer ' + pdfLiteralString('AI Flyer Builder local PDF export') + ' >>']);
	pageAllocations.forEach(function (allocation) {
		var record = allocation.record;
		var pointWidth = Number(record.pointWidth) || ((Number(record.cssWidth) || 1) * 0.75);
		var pointHeight = Number(record.pointHeight) || ((Number(record.cssHeight) || 1) * 0.75);
		var pixelWidth = Math.max(1, Math.round(Number(record.pixelWidth) || 1));
		var pixelHeight = Math.max(1, Math.round(Number(record.pixelHeight) || 1));
		var jpegBytes = record.jpegBytes instanceof Uint8Array ? record.jpegBytes : new Uint8Array(record.jpegBytes);
		setObject(allocation.imageId, [
			'<< /Type /XObject /Subtype /Image /Width ' + pixelWidth + ' /Height ' + pixelHeight +
			' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpegBytes.length + ' >>\nstream\n',
			jpegBytes,
			'\nendstream'
		]);
		var contentStream = 'q\n' + pdfNumberText(pointWidth) + ' 0 0 ' + pdfNumberText(pointHeight) + ' 0 0 cm\n/Im0 Do\nQ\n';
		setObject(allocation.contentId, ['<< /Length ' + contentStream.length + ' >>\nstream\n' + contentStream + 'endstream']);
		var pageText = '<< /Type /Page /Parent ' + pagesObjectId + ' 0 R /MediaBox [0 0 ' + pdfNumberText(pointWidth) + ' ' + pdfNumberText(pointHeight) + '] /Resources << /XObject << /Im0 ' + allocation.imageId + ' 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ' + allocation.contentId + ' 0 R';
		if (allocation.annotations.length) pageText += ' /Annots [' + allocation.annotations.map(function (annotation) { return annotation.id + ' 0 R'; }).join(' ') + ']';
		pageText += ' >>';
		setObject(allocation.pageId, [pageText]);
		allocation.annotations.forEach(function (annotation) {
			var rect = pdfLinkRectOnPage(annotation.link, record);
			setObject(annotation.id, ['<< /Type /Annot /Subtype /Link /Rect [' + rect.map(pdfNumberText).join(' ') + '] /Border [0 0 0] /A << /S /URI /URI ' + pdfLiteralString(annotation.link.url) + ' >> >>']);
		});
	});
	var chunks = [];
	var byteLength = 0;
	function appendBytes(bytes) { chunks.push(bytes); byteLength += bytes.length; }
	function appendText(text) { appendBytes(pdfAsciiBytes(text)); }
	appendText('%PDF-1.4\n');
	appendBytes(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
	var objectOffsets = new Array(nextObjectId).fill(0);
	for (var objectId = 1; objectId < nextObjectId; objectId++) {
		var objectParts = objectPartsById[objectId];
		if (!objectParts) throw new Error('PDF object ' + objectId + ' is missing');
		objectOffsets[objectId] = byteLength;
		appendText(objectId + ' 0 obj\n');
		objectParts.forEach(function (part) {
			if (typeof part === 'string') appendText(part);
			else appendBytes(part instanceof Uint8Array ? part : new Uint8Array(part));
		});
		appendText('\nendobj\n');
	}
	var xrefOffset = byteLength;
	var xrefText = 'xref\n0 ' + nextObjectId + '\n0000000000 65535 f \n';
	for (var offsetId = 1; offsetId < nextObjectId; offsetId++) xrefText += ('0000000000' + objectOffsets[offsetId]).slice(-10) + ' 00000 n \n';
	appendText(xrefText);
	appendText('trailer\n<< /Size ' + nextObjectId + ' /Root ' + catalogObjectId + ' 0 R /Info ' + infoObjectId + ' 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF\n');
	var bytes = new Uint8Array(byteLength);
	var cursor = 0;
	chunks.forEach(function (chunk) { bytes.set(chunk, cursor); cursor += chunk.length; });
	return { bytes: bytes, pageCount: pageAllocations.length, objectCount: nextObjectId - 1, xrefOffset: xrefOffset };
}
function normalizePdfLinkHref(rawHref) {
	var value = String(rawHref === undefined || rawHref === null ? '' : rawHref).trim();
	if (!value) return '';
	if (isSafeHref(value)) return value;
	return normalizeElementLinkUrl(value);
}
function collectFlyerPdfLinks(spec, format, renderedFlyerHtml, embeddedFontCss) {
	var links = [];
	if (!renderedFlyerHtml || typeof document === 'undefined' || !document.body) return links;
	var scopeWidth = Math.max(1, Number(format && format.w) || 1);
	var scopeHeight = Math.max(1, Number(format && format.h) || 1);
	var probe = document.createElement('div');
	probe.setAttribute('aria-hidden', 'true');
	probe.style.cssText = 'position:fixed;left:-100000px;top:0;width:' + scopeWidth + 'px;height:' + scopeHeight + 'px;overflow:hidden;visibility:hidden;pointer-events:none;z-index:-1;';
	probe.innerHTML = renderedFlyerHtml;
	var styleNode = document.createElement('style');
	styleNode.textContent = (embeddedFontCss ? embeddedFontCss + '\n' : '') + FLYER_CSS;
	probe.insertBefore(styleNode, probe.firstChild);
	document.body.appendChild(probe);
	try {
		var frame = probe.querySelector('.fl-flyer');
		if (!frame) return links;
		var frameRect = frame.getBoundingClientRect();
		var seenRects = {};
		function addLinkRect(node, rawHref, source) {
			var url = normalizePdfLinkHref(rawHref);
			if (!url || !node || !node.getBoundingClientRect) return;
			var rect = node.getBoundingClientRect();
			if (!rect || !isFinite(rect.left) || !isFinite(rect.top) || rect.width < 1 || rect.height < 1) return;
			var left = rect.left - frameRect.left;
			var top = rect.top - frameRect.top;
			var x1 = Math.max(0, Math.min(scopeWidth, left));
			var y1 = Math.max(0, Math.min(scopeHeight, top));
			var x2 = Math.max(0, Math.min(scopeWidth, left + rect.width));
			var y2 = Math.max(0, Math.min(scopeHeight, top + rect.height));
			if (x2 - x1 < 1 || y2 - y1 < 1) return;
			var dedupeKey = url + '|' + Math.round(x1) + '|' + Math.round(y1) + '|' + Math.round(x2 - x1) + '|' + Math.round(y2 - y1);
			if (seenRects[dedupeKey]) return;
			seenRects[dedupeKey] = true;
			links.push({ x: x1, y: y1, width: x2 - x1, height: y2 - y1, url: url, source: source || 'anchor' });
		}
		var anchors = frame.querySelectorAll('a[href]');
		for (var i = 0; i < anchors.length; i++) addLinkRect(anchors[i], anchors[i].getAttribute('href'), 'anchor');
		if (spec && spec.freeOverrides) {
			var overrides = normalizeFreeOverrides(spec.freeOverrides, spec);
			var overlayNodes = frame.querySelectorAll('a[data-fl-link-source]');
			var elementNodes = frame.querySelectorAll('[data-fl-element-id]');
			Object.keys(overrides).forEach(function (elementId) {
				var override = overrides[elementId];
				if (!override || !override.url) return;
				for (var overlayIndex = 0; overlayIndex < overlayNodes.length; overlayIndex++) {
					if (overlayNodes[overlayIndex].getAttribute('data-fl-link-source') === elementId) return;
				}
				var matchingNode = null;
				for (var elementIndex = 0; elementIndex < elementNodes.length; elementIndex++) {
					if (elementNodes[elementIndex].getAttribute('data-fl-element-id') === elementId) { matchingNode = elementNodes[elementIndex]; break; }
				}
				if (matchingNode) addLinkRect(matchingNode, override.url, elementId);
			});
		}
	} catch (e) {}
	finally {
		if (probe.parentNode) probe.parentNode.removeChild(probe);
	}
	return links;
}
function rasterizeSvgToDataUrl(svg, width, height, mimeType, quality, callback) {
	var sources = ['data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)];
	if (typeof Blob !== 'undefined' && window.URL && typeof URL.createObjectURL === 'function') sources.push('blob');
	var sourceIndex = 0;
	function drawLoadedImage(image) {
		try {
			var canvas = document.createElement('canvas');
			canvas.width = width;
			canvas.height = height;
			var context = canvas.getContext('2d');
			if (/image\/jpeg/i.test(String(mimeType || ''))) {
				context.fillStyle = '#ffffff';
				context.fillRect(0, 0, width, height);
			}
			context.drawImage(image, 0, 0, width, height);
			callback(null, canvas.toDataURL(mimeType || 'image/png', quality));
		} catch (e) {
			callback('a cross-origin photo blocks the canvas - use Export HTML instead');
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
function rasterizeSvgToPng(svg, width, height, callback) {
	rasterizeSvgToDataUrl(svg, width, height, 'image/png', undefined, callback);
}
function pdfPointSizeForFormat(format) {
	if (format && format.kind === 'print' && format.pw && format.ph) {
		return { width: format.pw * 72 / 25.4, height: format.ph * 72 / 25.4 };
	}
	return { width: (Number(format && format.w) || 1) * 0.75, height: (Number(format && format.h) || 1) * 0.75 };
}
function buildFlyerPdfPageRecord(entry, pageIndex, embeddedFontCss, callback) {
	var spec = entry && entry.flyer;
	var format = entry && entry.format;
	if (!spec || !format) { callback('page ' + (pageIndex + 1) + ' has no flyer or format'); return; }
	var preferredSourceFormatId = entry.flyerFormat || (entry.page && entry.page.flyerFormat) || '';
	var pdfFreeFit = freeDesignFormatFit(spec, format, preferredSourceFormatId);
	var pdfScopeToken = 'pdf-' + (pageIndex + 1) + '-' + ((entry.page && entry.page.id) || 'flyer');
	var flyerHtml = '';
	try {
		flyerHtml = renderFlyerHtml(spec, format, { freeFit: pdfFreeFit, cssScopeToken: pdfScopeToken });
	} catch (e) { callback('page ' + (pageIndex + 1) + ' could not be rendered'); return; }
	var links = collectFlyerPdfLinks(spec, format, flyerHtml, embeddedFontCss);
	prepareFlyerSvgMarkup(flyerHtml, function (markupErr, prepared) {
		if (markupErr || !prepared) { callback(markupErr || ('page ' + (pageIndex + 1) + ' could not be prepared')); return; }
		var pixelWidth = Math.max(1, Math.round(format.w * PDF_RASTER_SCALE));
		var pixelHeight = Math.max(1, Math.round(format.h * PDF_RASTER_SCALE));
		var svgStyleText = (embeddedFontCss ? embeddedFontCss + '\n' : '') + FLYER_CSS;
		var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + pixelWidth + '" height="' + pixelHeight + '" viewBox="0 0 ' + format.w + ' ' + format.h + '">' +
			'<foreignObject x="0" y="0" width="' + format.w + '" height="' + format.h + '">' +
			'<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + format.w + 'px;height:' + format.h + 'px;margin:0;padding:0;">' +
			'<style>' + xmlSafeText(svgStyleText) + '</style>' +
			prepared.markup + '</div></foreignObject></svg>';
		rasterizeSvgToDataUrl(svg, pixelWidth, pixelHeight, 'image/jpeg', PDF_JPEG_QUALITY, function (rasterErr, jpegDataUrl) {
			if (rasterErr || !jpegDataUrl) { callback(rasterErr || ('page ' + (pageIndex + 1) + ' could not be rasterized')); return; }
			var jpegBytes = dataUrlToBytes(jpegDataUrl);
			if (!jpegBytes || jpegBytes.length < 4) { callback('page ' + (pageIndex + 1) + ' produced an empty image'); return; }
			var pointSize = pdfPointSizeForFormat(format);
			callback(null, {
				pageIndex: pageIndex,
				cssWidth: format.w,
				cssHeight: format.h,
				pixelWidth: pixelWidth,
				pixelHeight: pixelHeight,
				pointWidth: pointSize.width,
				pointHeight: pointSize.height,
				jpegBytes: jpegBytes,
				links: links,
				warnings: prepared.warnings || [],
				failures: prepared.failures || []
			});
		});
	});
}
function buildFlyerPdfDocument(entries, title, callback) {
	var list = Array.isArray(entries) ? entries.filter(function (entry) { return !!(entry && entry.flyer && entry.format); }) : [];
	if (!list.length) { callback('there are no flyer pages to export'); return; }
	prepareFontsForDocument(list, function (combinedFontCss) {
		var pageRecords = [];
		var warnings = [];
		var failures = [];
		var index = 0;
		function nextPage() {
			if (index >= list.length) {
				var pdfData = null;
				try { pdfData = buildPdfDocumentFromPageImages(pageRecords, title || 'Flyer'); } catch (e) { callback('the PDF could not be assembled'); return; }
				if (!pdfData || !pdfData.bytes || !pdfData.bytes.length) { callback('the PDF could not be assembled'); return; }
				var blob = new Blob([pdfData.bytes], { type: 'application/pdf' });
				callback(null, { blob: blob, bytes: pdfData.bytes, pageCount: pageRecords.length, warnings: warnings, failures: failures, pages: pageRecords });
				return;
			}
			var pageIndex = index++;
			buildFlyerPdfPageRecord(list[pageIndex], pageIndex, combinedFontCss, function (pageErr, record) {
				if (pageErr || !record) { callback(pageErr || ('page ' + (pageIndex + 1) + ' could not be built')); return; }
				pageRecords.push(record);
				if (record.warnings && record.warnings.length) warnings = warnings.concat(record.warnings);
				if (record.failures && record.failures.length) failures = failures.concat(record.failures);
				nextPage();
			});
		}
		nextPage();
	});
}
function pdfExportDisabledForTool() {
	return String(readParamSafe('allowExportPdf', 'yes')) === 'no';
}
function pdfExportFilename(entries) {
	var activeEntry = activeDocumentExportEntry(entries);
	return fileBaseName(activeEntry.flyer, activeEntry.format) + (entries.length > 1 ? '-document' : '') + '.pdf';
}
function exportPdf() {
	if (pdfExportDisabledForTool()) { notify('PDF export is turned off for this tool.', 'warning'); return; }
	var entries = documentExportEntries();
	if (!entries.length) { notify('Build a flyer first - describe it in the chat.', 'warning'); return; }
	var activeEntry = activeDocumentExportEntry(entries);
	var filename = pdfExportFilename(entries);
	setExportBusy(true);
	buildFlyerPdfDocument(entries, activeEntry.flyer.headline || 'Flyer', function (buildErr, prepared) {
		setExportBusy(false);
		if (buildErr || !prepared || !prepared.blob) {
			notify('PDF export failed' + (buildErr ? ': ' + buildErr : '') + '.', 'error');
			return;
		}
		var ok = downloadBlob(filename, prepared.blob);
		var failureNotice = externalImageFailureNotice(prepared.failures || []);
		var missingCount = (prepared.failures || []).length || (prepared.warnings || []).length;
		var warningNote = failureNotice ? ' ' + failureNotice : (missingCount ? ' without ' + missingCount + ' photo' + (missingCount === 1 ? '' : 's') + ' (the CMS could not fetch it).' : '');
		var pageNote = entries.length > 1 ? ' (' + entries.length + ' pages)' : '';
		if (warningNote) {
			if (prepared.failures && prepared.failures.length && typeof console !== 'undefined' && console.warn) console.warn('[AIFlyer] PDF export external image failures:', prepared.failures);
			notify((ok ? 'PDF saved' + pageNote + '.' : 'PDF prepared but the browser blocked the download.') + warningNote, 'warning');
		} else {
			notify(ok ? 'PDF saved' + pageNote + '.' : 'PDF prepared but the browser blocked the download.', ok ? 'success' : 'warning');
		}
	});
}
function openPdfLinkModal(linkUrl, fileName) {
	_modalClickHandler = function (target) {
		var action = target.getAttribute('data-modal-act');
		if (action === 'close') { closeModal(); return; }
		if (action === 'copy-pdf-link') { copyText(linkUrl, 'Online PDF link copied.'); return; }
		if (action === 'open-pdf-link') {
			try {
				if (tool && typeof tool.openUrl === 'function') tool.openUrl(linkUrl);
				else window.open(linkUrl, '_blank');
			} catch (e) {}
		}
	};
	openModal(
		'<div class="fl-modal-head"><div class="fl-modal-title">Online PDF link</div>' +
		'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="close" aria-label="Close">✕</button></div>' +
		'<p class="fl-modal-sub">' + esc(fileName || 'PDF') + ' was uploaded to CMS storage. Share this link to download the PDF.</p>' +
		'<input type="text" class="fl-design-input" id="fl-online-pdf-link" readonly aria-label="Online PDF link" value="' + escAttr(linkUrl) + '" style="width:100%">' +
		'<div class="fl-modal-actions">' +
		'<button type="button" class="fl-btn fl-btn-ghost" data-modal-act="close">Close</button>' +
		'<button type="button" class="fl-btn fl-btn-outline" data-modal-act="copy-pdf-link">Copy link</button>' +
		'<button type="button" class="fl-btn fl-btn-primary" data-modal-act="open-pdf-link">Open PDF</button>' +
		'</div>'
	);
}
function exportPdfOnlineLink() {
	if (pdfExportDisabledForTool()) { notify('PDF export is turned off for this tool.', 'warning'); return; }
	var entries = documentExportEntries();
	if (!entries.length) { notify('Build a flyer first - describe it in the chat.', 'warning'); return; }
	if (String(readParamSafe('allowBinaryUpload', 'yes')) === 'no' || !tool || typeof tool.requestUploadBinary !== 'function') {
		notify('Online PDF link is unavailable - enable Binary Upload for this tool.', 'warning');
		return;
	}
	var activeEntry = activeDocumentExportEntry(entries);
	var filename = pdfExportFilename(entries);
	setExportBusy(true);
	buildFlyerPdfDocument(entries, activeEntry.flyer.headline || 'Flyer', function (buildErr, prepared) {
		if (buildErr || !prepared || !prepared.bytes) {
			setExportBusy(false);
			notify('Online PDF link failed' + (buildErr ? ': ' + buildErr : '') + '.', 'error');
			return;
		}
		var pdfDataUrl = '';
		try { pdfDataUrl = bytesToDataUrl(prepared.bytes, 'application/pdf'); } catch (e) { pdfDataUrl = ''; }
		if (!pdfDataUrl) { setExportBusy(false); notify('Online PDF link failed: the PDF could not be encoded.', 'error'); return; }
		try {
			tool.requestUploadBinary({ dataUrl: pdfDataUrl, name: filename, contentType: 'application/pdf' }, function (uploadErr, uploaded) {
				setExportBusy(false);
				if (uploadErr || !uploaded || !uploaded.url) {
					notify('Online PDF upload failed' + (uploadErr ? ': ' + uploadErr : '') + '.', 'error');
					return;
				}
				var linkUrl = String(uploaded.url || '').trim();
				if (!linkUrl) { notify('Online PDF upload returned no link.', 'error'); return; }
				var failureNotice = externalImageFailureNotice(prepared.failures || []);
				var missingCount = (prepared.failures || []).length || (prepared.warnings || []).length;
				openPdfLinkModal(linkUrl, filename);
				if (failureNotice) notify('Online PDF link ready. ' + failureNotice, 'warning');
				else notify(missingCount ? 'Online PDF link ready without ' + missingCount + ' photo' + (missingCount === 1 ? '' : 's') + '.' : 'Online PDF link ready.', missingCount ? 'warning' : 'success');
			});
		} catch (uploadThrow) {
			setExportBusy(false);
			notify('Online PDF upload failed: the CMS upload request could not start.', 'error');
		}
	});
}
function downloadHtmlFile() {
	var entries = documentExportEntries();
	if (!entries.length) { notify('Build a flyer first - describe it in the chat.', 'warning'); return; }
	var activeEntry = activeDocumentExportEntry(entries);
	var filename = fileBaseName(activeEntry.flyer, activeEntry.format) + (entries.length > 1 ? '-document' : '');
	prepareFontsForDocument(entries, function (combinedFontCss) {
		var prepared = [];
		var index = 0;
		function nextEntry() {
			if (index >= entries.length) {
				var html = buildDocumentExportHtml(prepared, activeEntry.flyer.headline || 'Flyer', combinedFontCss);
				var ok = downloadTextFile(filename + '.html', html, 'text/html;charset=utf-8');
				notify(ok ? 'Standalone HTML saved.' : 'Download was blocked - use Copy HTML instead.', ok ? 'success' : 'warning');
				return;
			}
			var entry = entries[index++];
			resolveImageDataUrl(entry.flyer.image && entry.flyer.image.url, function (dataUrl) {
				prepared.push(Object.assign({}, entry, { imageOverrideUrl: dataUrl || '' }));
				nextEntry();
			});
		}
		nextEntry();
	});
}
function copyHtmlToClipboard() {
	var entries = documentExportEntries();
	if (!entries.length) { notify('Build a flyer first - describe it in the chat.', 'warning'); return; }
	var activeEntry = activeDocumentExportEntry(entries);
	prepareFontsForDocument(entries, function (combinedFontCss) {
		copyText(buildDocumentExportHtml(entries, activeEntry.flyer.headline || 'Flyer', combinedFontCss), entries.length > 1 ? 'Standalone HTML copied for all ' + entries.length + ' pages' : 'Standalone HTML copied');
	});
}
function copyEmbedHtmlToClipboard() {
	if (!DB.flyer) { notify('Build a flyer first - describe it in the chat.', 'warning'); return; }
	var format = formatById(DB.format);
	var spec = DB.flyer;
	prepareFontsForSpec(spec, function (fontPreparation) {
		resolveImageDataUrl(spec.image && spec.image.url, function (dataUrl) {
			copyText(buildEmbedHtml(spec, format, dataUrl || '', fontPreparation && fontPreparation.css ? fontPreparation.css : ''), 'Embed HTML copied - paste it into a webpage');
		});
	});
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
			var failureNotice = externalImageFailureNotice(built.failures || []);
			var missingCount = (built.failures || []).length || (built.warnings || []).length;
			var warningNote = failureNotice ? ' ' + failureNotice : (missingCount ? ' without ' + missingCount + ' photo' + (missingCount === 1 ? '' : 's') + ' (the CMS could not fetch it).' : '');
			if (warningNote) notify((ok ? 'PNG image saved.' : 'PNG prepared but the browser blocked the download.') + warningNote, 'warning');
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
	var logoImages = freeDesignLogoImages(spec);
	if (logoImages.length) add('ok', 'Company logo included (' + logoImages.length + ' image' + (logoImages.length === 1 ? '' : 's') + ')');
	if (spec.freeDesign && spec.freeDesign.html) add('ok', 'Free design: custom HTML/CSS (sanitised and scoped)');
	if (spec.cta && spec.cta.url && spec.cta.url.length > 64) add('warn', 'The CTA link is long — show a short link in detail and keep the full URL in the link');
	if (spec.image && spec.image.url) {
		if (photoCreditText(spec)) add('ok', 'Photo credit included: ' + truncate(spec.image.credit, 54));
		else if (imageCreditIsRequired(spec.image)) add('warn', 'Photo licence requires a credit line - ask the AI to copy the credit');
		else if (spec.image.creditRequired === false) add('ok', 'Photo credit not required for this licence');
	}
	if (_readabilityInfo) {
		if (formatNeedsMobileReadability(format)) {
			if (_readabilityInfo.screenPx >= 12) add('ok', 'Mobile text: smallest line is about ' + _readabilityInfo.screenPx + ' px on a 390 px phone' + (format.mobileReadable ? ' - A4 readable without zoom' : ''));
			else add('warn', 'Smallest text is about ' + _readabilityInfo.screenPx + ' px on a 390 px phone (' + (_readabilityInfo.text || 'small text') + ') — raise it or cut words' + (format.mobileReadable ? ' so the A4 design is readable without zoom' : ''));
		}
		if (format.kind === 'print') {
			if (_readabilityInfo.printPt >= 8) add('ok', 'Print text: smallest line is about ' + _readabilityInfo.printPt + ' pt');
			else add('warn', 'Smallest print text is about ' + _readabilityInfo.printPt + ' pt — raise it');
		}
	}
	collectFontRequestsForSpec(spec).forEach(function (fontRequest) {
		var fontState = googleFontStatusForFamily(fontRequest.family, fontRequest.sampleText);
		if (fontState.status === 'ready') add('ok', 'Web font loaded: ' + fontState.family);
		else if (fontState.status === 'error') add('warn', 'Web font unavailable: ' + fontState.family + ' - ' + googleFontFailureReasonText(fontState.error) + '; system fallback is used');
	});
	if (_textOverlapInfo && _textOverlapInfo.count) {
		var overlapAdvice = 'increase spacing or line-height, shorten the title or move the elements apart';
		if ((_textOverlapInfo.pairs || []).some(function (pair) { return /decorative/.test(pair.reason || ''); })) overlapAdvice = 'remove the duplicate decorative text layer or move it apart';
		add('bad', 'Text overlaps: ' + _textOverlapInfo.count + ' overlapping text area' + (_textOverlapInfo.count === 1 ? '' : 's') + ' detected' + (_textOverlapInfo.samples && _textOverlapInfo.samples.length ? ' (' + _textOverlapInfo.samples[0] + ')' : '') + ' — ' + overlapAdvice);
	} else if (_textOverlapInfo && _textOverlapInfo.lines >= 2) {
		add('ok', 'No overlapping text detected across ' + _textOverlapInfo.lines + ' text lines');
	}
	if (_visibleAreaInfo && _visibleAreaInfo.count) {
		add('bad', 'Content goes outside the visible frame: ' + _visibleAreaInfo.count + ' element' + (_visibleAreaInfo.count === 1 ? '' : 's') + ' detected' + (_visibleAreaInfo.samples && _visibleAreaInfo.samples.length ? ' (' + _visibleAreaInfo.samples[0] + ')' : '') + ' - move it inside the frame; only aria-hidden decorations may bleed past the edge');
	}
	if (_overflowInfo && _overflowInfo.overflow) add('bad', 'Content is taller than the frame — remove a point, shorten the headline or adjust the layout in chat');
	return checks;
}
function googleFontFailureReasonText(errorCode) {
	var code = String(errorCode || '');
	if (code === 'blocked_host' || code === 'not_configured') return 'the CMS blocked the Google Fonts hosts (allow fonts.googleapis.com and fonts.gstatic.com in File Fetch settings)';
	if (code === 'network' || code === 'timeout') return 'the Google Fonts request failed (check the network or host allowlist)';
	if (code === 'http_error' || code === 'no_font_faces') return 'the family name was not found on Google Fonts (use an exact family name)';
	if (code === 'no_font_glyphs') return 'the font does not cover the flyer characters';
	return 'the font file could not be loaded';
}

/* ══ Runtime state ══ */
var DB = defaultDB();
var CHAT = { messages: [] };
var CHAT_PLACEHOLDER = 'Describe the flyer: what, when, where, price, contact…';
var _sessions = [];
var _sessionsLoaded = false;
var _sessionsError = false;
var _activeSessionId = '';
var _pageChatMessageCache = {};
var _aiBusy = false;
var _latestPromptUserText = '';
var _aiStageText = '';
var _aiStreamChars = 0;
var _aiRequestId = 0;
var _aiWatchdog = null;
var _aiWatchdogResetAt = 0;
var AI_RESPONSE_IDLE_TIMEOUT_MS = 180000;
var _exportBusy = false;
var _pendingImage = null;
var _referenceBusy = false;
var _imageLibrary = { query: '', source: 'commons', results: [], searchedQuery: '', searching: false, loadingMore: false, hasMore: false, pageNumber: 1, picking: '', error: '', thumbCache: {}, searchToken: 0, urlDraft: '' };
var _imageDataCache = {};
var _fontPreviewRenderToken = 0;
var _overflowInfo = null;
var _visibleAreaInfo = null;
var _readabilityInfo = null;
var _textOverlapInfo = null;
var _overrideContrastInfo = {};
var _elementSelection = null;
var _multiSelectionFreeIds = [];
var _revealElementListSelection = false;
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
var _sharedPhotoDeleteId = '';
var _sharedPhotoDeleteBusy = false;
var _sharedMemoryDraft = null;
var _designsModalTab = 'versions';
var _altRenameId = '';
var _designStatus = '';
var _previewSideTab = 'checks';
var _previewSideMajorTab = 'design';
var _elementListTypeFilter = 'all';
var _elementListGroupFilter = 'all';
var _elementAdvancedOpen = false;
var _captionEditing = false;
var _designUndoStack = [];
var _designRedoStack = [];
var _lastCommittedDesignSnapshotKey = null;
var _designUndoRestoreInProgress = false;
var _webPageImportRequestToken = 0;
var _webPageImportBusy = false;
var _agentRunActive = false;
var _agentRunToken = 0;
var _autoVersionCaptureSuspended = false;
var _lastAutoVersionPagesJson = '';
var _companyProfiles = [];
var _companyProfile = null;
var _companyProfileLoading = false;
var _companyProfileError = '';

/* ══ Persistence ══ */
function persist(skipAutoSave, skipAutoVersion) {
	if (!_designUndoRestoreInProgress) recordDesignUndoSnapshotIfChanged();
	syncActiveAlternative();
	if (!skipAutoVersion && !_autoVersionCaptureSuspended) recordAutoVersionIfChanged();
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
function aiWorkInProgress() {
	return _aiBusy || _agentRunActive;
}
function leftPanelWorkInProgress() {
	return aiWorkInProgress() || _referenceBusy;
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
	var leftPanelWorking = leftPanelWorkInProgress();
	if (app) app.classList.toggle('fl-ai-working', leftPanelWorking);
	var chatPanel = document.querySelector('.fl-chat-panel');
	if (chatPanel) chatPanel.setAttribute('aria-busy', leftPanelWorking ? 'true' : 'false');
	var input = el('fl-chat-input');
	if (input) input.disabled = locked || leftPanelWorking;
	var sendBtn = el('btn-chat-send');
	if (sendBtn) sendBtn.disabled = locked || leftPanelWorking;
	var attach = el('btn-attach');
	if (attach) attach.disabled = locked || leftPanelWorking;
	var referenceBtn = el('btn-reference');
	if (referenceBtn) referenceBtn.disabled = locked || leftPanelWorking;
	var referenceClear = el('btn-ref-clear');
	if (referenceClear) referenceClear.disabled = locked || leftPanelWorking;
	var attachClear = el('btn-attach-clear');
	if (attachClear) attachClear.disabled = locked || leftPanelWorking;
	var newChat = el('btn-new-chat');
	if (newChat) newChat.disabled = locked || leftPanelWorking;
	var importPageButton = el('btn-import-page');
	if (importPageButton) importPageButton.disabled = locked || leftPanelWorking;
	renderPreviewSide();
	renderElementBar();
	renderCaption();
	renderPagesBar();
	updateUndoRedoButtons();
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
function cloneChatMessages(messages) {
	var list = Array.isArray(messages) ? messages : [];
	try { return JSON.parse(JSON.stringify(list)); } catch (e) { return list.slice(); }
}
function sessionMessageList(session) {
	var dcb = (session && session.productData && session.productData.data_categoriesBased) || {};
	return Array.isArray(dcb.messages) ? dcb.messages : [];
}
function findSessionRecordById(sessionId) {
	var targetId = String(sessionId || '');
	if (!targetId) return null;
	for (var i = 0; i < _sessions.length; i++) if (_sessions[i] && _sessions[i].id === targetId) return _sessions[i];
	return null;
}
function sessionIdForPage(pageId) {
	var targetId = String(pageId || '');
	if (!targetId || !DB || !DB.pageChatSessionIds) return '';
	return String(DB.pageChatSessionIds[targetId] || '');
}
function cacheActivePageChatMessages() {
	if (!DB || !DB.activePageId) return;
	_pageChatMessageCache[DB.activePageId] = cloneChatMessages(CHAT.messages);
}
function chatMessagesForPage(pageId) {
	var targetId = String(pageId || '');
	if (!targetId) return [];
	if (Object.prototype.hasOwnProperty.call(_pageChatMessageCache, targetId)) return cloneChatMessages(_pageChatMessageCache[targetId]);
	var mappedSessionId = sessionIdForPage(targetId);
	if (mappedSessionId) {
		var session = findSessionRecordById(mappedSessionId);
		if (session) {
			var loadedMessages = sanitizeSessionMessages(sessionMessageList(session));
			_pageChatMessageCache[targetId] = cloneChatMessages(loadedMessages);
			return cloneChatMessages(loadedMessages);
		}
	}
	if (DB && DB.chatCache && Array.isArray(DB.chatCache.messages) && DB.chatCache.messages.length) {
		var cachedSessionId = String(DB.chatCache.sessionId || '');
		var firstPageId = (DB.pages && DB.pages[0] && DB.pages[0].id) || '';
		if ((mappedSessionId && cachedSessionId === mappedSessionId) || (!mappedSessionId && !cachedSessionId && targetId === firstPageId)) {
			var cachedMessages = sanitizeSessionMessages(DB.chatCache.messages);
			_pageChatMessageCache[targetId] = cloneChatMessages(cachedMessages);
			return cloneChatMessages(cachedMessages);
		}
	}
	return [];
}
function applyActivePageChatState(pageId) {
	var targetId = String(pageId || (DB && DB.activePageId) || '');
	_activeSessionId = sessionIdForPage(targetId);
	if (DB) DB.activeSessionId = _activeSessionId;
	CHAT.messages = chatMessagesForPage(targetId);
}
function adoptLoadedSessionsToPageChats() {
	if (!DB || !Array.isArray(DB.pages) || !DB.pages.length) return;
	if (!DB.pageChatSessionIds || typeof DB.pageChatSessionIds !== 'object') DB.pageChatSessionIds = {};
	var validPageIds = {};
	DB.pages.forEach(function (page) { if (page && page.id) validPageIds[page.id] = true; });
	_sessions.forEach(function (session) {
		var dcb = (session && session.productData && session.productData.data_categoriesBased) || {};
		var pageId = String(dcb._pageId || '');
		if (pageId && validPageIds[pageId] && !DB.pageChatSessionIds[pageId]) DB.pageChatSessionIds[pageId] = session.id;
	});
	var mappedSessionIds = {};
	Object.keys(DB.pageChatSessionIds).forEach(function (pageId) { mappedSessionIds[DB.pageChatSessionIds[pageId]] = true; });
	var firstPageId = DB.pages[0].id;
	var legacySessionId = String(DB.activeSessionId || (DB.chatCache && DB.chatCache.sessionId) || '');
	if (!DB.pageChatSessionIds[firstPageId] && legacySessionId && findSessionRecordById(legacySessionId)) {
		DB.pageChatSessionIds[firstPageId] = legacySessionId;
	}
	if (!DB.pageChatSessionIds[firstPageId] && _sessions.length === 1 && !mappedSessionIds[_sessions[0].id]) {
		DB.pageChatSessionIds[firstPageId] = _sessions[0].id;
	}
	if (!DB.pageChatSessionIds[firstPageId] && DB.chatCache && Array.isArray(DB.chatCache.messages) && DB.chatCache.messages.length && !_pageChatMessageCache[firstPageId]) {
		_pageChatMessageCache[firstPageId] = sanitizeSessionMessages(DB.chatCache.messages);
	}
	DB.activeSessionId = DB.pageChatSessionIds[DB.activePageId] || '';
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
	var targetPageId = DB.activePageId || '';
	var targetPageName = (activePage() && activePage().name) || '';
	tool.requestObjects('create', {
		mainObjectType: SESSION_TYPE,
		name: 'New Flyer',
		productData: {
			data_categoriesBased: {
				messages: [],
				createdAt: nowIso(),
				updatedAt: nowIso(),
				createdBy: { userId: user.id || 'anon', userName: user.name || 'User' },
				_pageId: targetPageId,
				pageName: targetPageName,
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
		if (!session.productData) session.productData = { data_categoriesBased: {} };
		if (!session.productData.data_categoriesBased) session.productData.data_categoriesBased = {};
		session.productData.data_categoriesBased._pageId = targetPageId;
		if (targetPageId) {
			if (!DB.pageChatSessionIds || typeof DB.pageChatSessionIds !== 'object') DB.pageChatSessionIds = {};
			DB.pageChatSessionIds[targetPageId] = session.id;
			if (DB.activePageId === targetPageId) {
				_activeSessionId = session.id;
				DB.activeSessionId = session.id;
			}
		}
		if (session._parentObjectId && !DB._parentRecordId) DB._parentRecordId = session._parentObjectId;
		_sessions.unshift(session);
		if (callback) callback(session);
	});
}
var _sessionSaveQueue = [];
var _sessionSaveRunning = false;
function saveCurrentSession() {
	cacheActivePageChatMessages();
	if (!_activeSessionId || _sessionsError || typeof tool.requestObjects !== 'function') return;
	var snapshotMessages = cloneChatMessages(CHAT.messages);
	var localSession = findSessionRecordById(_activeSessionId);
	if (localSession) {
		if (!localSession.productData) localSession.productData = { data_categoriesBased: {} };
		if (!localSession.productData.data_categoriesBased) localSession.productData.data_categoriesBased = {};
		localSession.productData.data_categoriesBased.messages = cloneChatMessages(snapshotMessages);
		localSession.productData.data_categoriesBased.updatedAt = nowIso();
		if (DB.activePageId) localSession.productData.data_categoriesBased._pageId = DB.activePageId;
		localSession.updated = nowIso();
	}
	_sessionSaveQueue.push({ sessionId: _activeSessionId, messages: snapshotMessages, pageId: DB.activePageId || '' });
	flushSessionSaveQueue();
}
function flushSessionSaveQueue() {
	if (_sessionSaveRunning || !_sessionSaveQueue.length) return;
	var pending = _sessionSaveQueue.shift();
	if (!pending || typeof tool.requestObjects !== 'function') { flushSessionSaveQueue(); return; }
	_sessionSaveRunning = true;
	try {
		tool.requestObjects('update', {
			mainObjectType: SESSION_TYPE,
			objectId: pending.sessionId,
			productData: { data_categoriesBased: { messages: pending.messages, updatedAt: nowIso() } }
		}, function (err) {
			if (err) console.warn('[Flyer] chat session save failed:', err);
			_sessionSaveRunning = false;
			flushSessionSaveQueue();
		});
	} catch (e) {
		console.warn('[Flyer] chat session save failed:', e);
		_sessionSaveRunning = false;
		flushSessionSaveQueue();
	}
}
function repairInterruptedAgentPlans() {
	if (_agentRunActive) return false;
	var changed = false;
	for (var i = 0; i < CHAT.messages.length; i++) {
		var message = CHAT.messages[i];
		if (!message || message.kind !== 'agent-plan' || !message.meta || !message.meta.agentPlan) continue;
		var plan = message.meta.agentPlan;
		if (!Array.isArray(plan.steps)) continue;
		var hasOpenStep = plan.status === 'running' || plan.status === 'pending' || plan.steps.some(function (step) { return step && (step.status === 'running' || step.status === 'pending'); });
		if (!hasOpenStep) continue;
		var laterMessages = CHAT.messages.slice(i + 1);
		var laterBuild = laterMessages.some(function (entry) { return entry && entry.role === 'ai' && entry.kind === 'build'; });
		var laterError = laterMessages.some(function (entry) { return entry && entry.role === 'ai' && entry.isError; });
		plan.steps.forEach(function (step) {
			if (!step || (step.status !== 'running' && step.status !== 'pending')) return;
			if (laterBuild && (step.id === 'analyze' || step.id === 'design' || step.id === 'apply')) {
				step.status = 'done';
				step.detail = step.detail || 'Completed before the page reloaded.';
			} else if (laterBuild) {
				step.status = 'skipped';
				step.detail = 'Not finished - the page reloaded after applying the design. Review the flyer checks and retry if needed.';
			} else {
				step.status = step.status === 'running' ? 'failed' : 'skipped';
				step.detail = 'Interrupted by a page reload.';
			}
		});
		(plan.requestItems || []).forEach(function (item) {
			if (!item || (item.status !== 'running' && item.status !== 'pending')) return;
			if (laterBuild) {
				item.status = 'done';
				item.detail = item.detail || 'Applied before the page reloaded.';
			} else {
				item.status = item.status === 'running' ? 'failed' : 'skipped';
				item.detail = 'Interrupted by a page reload.';
			}
		});
		if (laterBuild && !laterError) {
			plan.status = 'completed';
			plan.note = plan.note || 'Task list was interrupted by a page reload after applying the design; final verification did not finish.';
		} else {
			plan.status = 'failed';
			plan.note = 'Task list was interrupted by a page reload.';
		}
		plan.finishedAt = plan.finishedAt || nowIso();
		changed = true;
	}
	return changed;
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
	var targetPageId = DB.activePageId || '';
	var mappedSessionId = sessionIdForPage(targetPageId);
	if (mappedSessionId) {
		_activeSessionId = mappedSessionId;
		DB.activeSessionId = mappedSessionId;
		callback(); return;
	}
	if (_activeSessionId && !mappedSessionId) {
		if (!DB.pageChatSessionIds || typeof DB.pageChatSessionIds !== 'object') DB.pageChatSessionIds = {};
		DB.pageChatSessionIds[targetPageId] = _activeSessionId;
		callback(); return;
	}
	if (_sessionsError || typeof tool.requestObjects !== 'function') { _sessionsError = true; callback(); return; }
	createSession(function (session) {
		if (!session) { callback(); return; }
		callback();
	});
}

/* ══ AI call pipeline ══ */
function clearAiWatchdog() {
	if (_aiWatchdog) { clearTimeout(_aiWatchdog); _aiWatchdog = null; }
	_aiWatchdogResetAt = 0;
}
function resetAiWatchdog() {
	clearAiWatchdog();
	if (!_aiBusy) return;
	_aiWatchdogResetAt = Date.now();
	_aiWatchdog = setTimeout(handleAiTimeout, AI_RESPONSE_IDLE_TIMEOUT_MS);
}
function touchAiWatchdog() {
	if (!_aiBusy) return;
	if (Date.now() - _aiWatchdogResetAt < 5000) return;
	resetAiWatchdog();
}
function abortRunningAgentPlanForTimeout() {
	_agentRunToken += 1;
	_agentRunActive = false;
	for (var i = CHAT.messages.length - 1; i >= 0; i--) {
		var message = CHAT.messages[i];
		if (message && message.kind === 'agent-plan' && message.meta && message.meta.agentPlan) {
			var plan = message.meta.agentPlan;
			if (plan.status === 'running' || plan.status === 'pending') {
				plan.status = 'failed';
				plan.note = 'The AI took too long to respond.';
				plan.finishedAt = nowIso();
				(plan.steps || []).forEach(function (step) {
					if (step.status === 'running') step.status = 'failed';
					else if (step.status === 'pending') { step.status = 'skipped'; step.detail = 'Stopped after the AI response timed out.'; }
				});
				(plan.requestItems || []).forEach(function (item) {
					if (item.status === 'running') { item.status = 'failed'; item.detail = 'Stopped after the AI response timed out.'; }
					else if (item.status === 'pending') { item.status = 'skipped'; item.detail = 'Stopped before this change was applied.'; }
				});
			}
			break;
		}
	}
}
function handleAiTimeout() {
	if (!_aiBusy && !_agentRunActive) return;
	clearAiWatchdog();
	_aiRequestId += 1;
	abortRunningAgentPlanForTimeout();
	_aiBusy = false;
	_aiStageText = '';
	_aiStreamChars = 0;
	appendAiMessage({ text: 'The AI took too long to respond. Please try again.', kind: 'error', isError: true, suggestions: [] });
	renderChat();
	updateAiProgress();
	lockUI(_readOnly);
	saveCurrentSession();
	persist();
}
function setAiBusy(busy, stageText) {
	_aiBusy = !!busy;
	if (busy) {
		_aiStageText = stageText || 'Designing your flyer…';
		_aiStreamChars = 0;
	} else {
		_aiStageText = '';
	}
	clearAiWatchdog();
	if (busy) resetAiWatchdog();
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
	resetAiWatchdog();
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
					touchAiWatchdog();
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
/* ══ Agent image search - CMS flyer photos + free internet libraries ══ */
var IMAGE_SEARCH_MAX_QUERIES = 3;
var IMAGE_SEARCH_MAX_WEB_QUERIES = 2;
var IMAGE_SEARCH_MAX_CMS_RESULTS = 6;
var IMAGE_SEARCH_MAX_WEB_RESULTS = 10;
var IMAGE_SEARCH_WEB_WAIT_MS = 15000;
var IMAGE_SEARCH_STOP_WORDS = {
	the: 1, and: 1, for: 1, with: 1, from: 1, this: 1, that: 1, into: 1, onto: 1, about: 1, over: 1, under: 1,
	photo: 1, photos: 1, image: 1, images: 1, picture: 1, pictures: 1, photograph: 1, photographs: 1,
	background: 1, banner: 1, flyer: 1, poster: 1, graphic: 1, visual: 1, free: 1, stock: 1, library: 1, search: 1,
	relevant: 1, related: 1, suitable: 1, matching: 1, nice: 1, good: 1, best: 1, style: 1, look: 1
};
function canonicalImageSearchToken(rawToken) {
	var value = String(rawToken || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
	if (!value) return '';
	value = value.replace(/colour/g, 'color').replace(/favourite/g, 'favorite').replace(/organis/g, 'organiz');
	return value;
}
function imageSearchTokens(value) {
	var out = [];
	String(value || '').toLowerCase().split(/[^a-z0-9]+/).forEach(function (rawToken) {
		var token = canonicalImageSearchToken(rawToken);
		if (token.length < 3 || IMAGE_SEARCH_STOP_WORDS[token]) return;
		if (out.indexOf(token) === -1) out.push(token);
	});
	return out;
}
function imageSearchTokenMatches(queryToken, resourceToken) {
	if (!queryToken || !resourceToken) return false;
	if (queryToken === resourceToken) return true;
	if (queryToken.length >= 4 && resourceToken.length >= 4 && (resourceToken.indexOf(queryToken) === 0 || queryToken.indexOf(resourceToken) === 0)) return true;
	return false;
}
function imageFileNameFromUrl(url) {
	try {
		var clean = String(url || '').split(/[?#]/)[0];
		var name = clean.split('/').pop() || '';
		name = decodeURIComponent(name);
		return cleanText(name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' '), 100);
	} catch (e) { return ''; }
}
function htmlAttributeValueFromTag(tagText, attributeName) {
	var pattern = new RegExp('\\b' + attributeName + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i');
	var match = pattern.exec(String(tagText || ''));
	if (!match) return '';
	return String(match[1] || match[2] || match[3] || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}
function flyerImageEntriesFromHtml(html) {
	var out = [];
	var seen = {};
	var textHtml = String(html || '');
	var pattern = /<img\b[^>]*>/gi;
	var match;
	while ((match = pattern.exec(textHtml)) !== null) {
		var url = safeImageUrl(htmlAttributeValueFromTag(match[0], 'src'));
		if (!url || seen[url]) continue;
		seen[url] = true;
		out.push({ url: url, alt: cleanText(htmlAttributeValueFromTag(match[0], 'alt'), 120) });
	}
	return out;
}
function flyerImageUrlsFromHtml(html) {
	return flyerImageEntriesFromHtml(html).map(function (entry) { return entry.url; });
}
function cmsFlyerImageResources() {
	var resources = [];
	var seenUrls = {};
	function addResource(entry) {
		if (!entry) return;
		var url = usableImageUrl(entry.url);
		if (!url || seenUrls[url]) return;
		seenUrls[url] = true;
		var fallbackTitle = imageFileNameFromUrl(url);
		var title = cleanText(entry.title || entry.name || entry.alt, 120) || fallbackTitle || 'Flyer photo';
		var credit = cleanText(entry.credit, 180);
		var license = cleanText(entry.license, 120);
		var creditRequired = entry.creditRequired === false ? false : (entry.creditRequired === true ? true : (credit ? imageCreditIsRequired({ credit: credit, license: license }) : false));
		resources.push({
			id: cleanText(entry.id, 80) || uid('cmsimg'),
			origin: 'cms',
			source: cleanText(entry.source, 60) || 'CMS flyer resources',
			sourceId: 'cms',
			title: title,
			name: cleanText(entry.name, 120) || title,
			alt: cleanText(entry.alt, 120) || title,
			url: url,
			imageUrl: url,
			thumbUrl: url,
			downloadUrl: url,
			landingUrl: safeUrl(entry.landingUrl || entry.sourceUrl || entry.creditUrl || ''),
			width: Number(entry.width) || 0,
			height: Number(entry.height) || 0,
			license: license,
			credit: credit,
			creditUrl: safeUrl(entry.creditUrl || entry.sourceUrl || ''),
			creditRequired: creditRequired
		});
	}
	sharedScopeImages().forEach(function (image) {
		addResource({ id: image.id, url: image.url, name: image.name, alt: image.alt || image.name, title: image.title || image.alt || image.name, source: image.source || 'CMS flyer photo', width: image.width, height: image.height, license: image.license, credit: image.credit, creditUrl: image.creditUrl, sourceUrl: image.sourceUrl, creditRequired: image.creditRequired });
	});
	var scannedFlyerCount = 0;
	function addFlyerImages(flyer) {
		if (!flyer || scannedFlyerCount >= 30) return;
		scannedFlyerCount += 1;
		if (flyer.image && flyer.image.url) {
			addResource({ url: flyer.image.url, title: flyer.image.alt, name: flyer.image.alt, alt: flyer.image.alt, credit: flyer.image.credit, creditUrl: flyer.image.creditUrl, license: flyer.image.license, creditRequired: flyer.image.creditRequired, source: 'Flyer photo' });
		}
		var html = flyer.freeDesign && flyer.freeDesign.html ? flyer.freeDesign.html : '';
		flyerImageEntriesFromHtml(html).forEach(function (imageEntry) {
			var fallbackTitle = imageFileNameFromUrl(imageEntry.url);
			var title = cleanText(imageEntry.alt, 120) || fallbackTitle;
			addResource({ url: imageEntry.url, title: title, name: title, alt: title, source: 'Flyer photo' });
		});
	}
	(DB.pages || []).forEach(function (page) { if (page) addFlyerImages(page.flyer); });
	(DB.alternatives || []).forEach(function (alternative) { if (alternative) addFlyerImages(alternative.flyer); });
	(DB.savedVersions || []).slice(0, 8).forEach(function (version) {
		(version && version.pages || []).forEach(function (page) { if (page) addFlyerImages(page.flyer); });
	});
	return resources;
}
function searchCmsImageResources(queries, limit, resourcesOverride) {
	var queryTokenLists = (Array.isArray(queries) ? queries : []).map(imageSearchTokens).filter(function (tokens) { return tokens.length > 0; });
	if (!queryTokenLists.length) return [];
	var matches = [];
	var cmsResources = Array.isArray(resourcesOverride) ? resourcesOverride : cmsFlyerImageResources();
	cmsResources.forEach(function (resource) {
		var resourceTokens = imageSearchTokens([resource.title, resource.name, resource.alt, resource.source, resource.credit, resource.license, imageFileNameFromUrl(resource.url)].join(' '));
		if (!resourceTokens.length) return;
		var bestScore = 0;
		var bestQueryIndex = -1;
		queryTokenLists.forEach(function (queryTokens, queryIndex) {
			var score = 0;
			queryTokens.forEach(function (queryToken) {
				if (resourceTokens.some(function (resourceToken) { return imageSearchTokenMatches(queryToken, resourceToken); })) score += 1;
			});
			if (score > bestScore) { bestScore = score; bestQueryIndex = queryIndex; }
		});
		if (bestScore > 0) matches.push({ resource: resource, score: bestScore, queryIndex: bestQueryIndex });
	});
	matches.sort(function (a, b) { return (b.score - a.score) || (a.queryIndex - b.queryIndex); });
	return matches.slice(0, limit || IMAGE_SEARCH_MAX_CMS_RESULTS).map(function (match) { return match.resource; });
}
function webImageCandidateFromResult(result) {
	if (!result || typeof result !== 'object') return null;
	var imageUrl = usableImageUrl(result.imageUrl || result.downloadUrl || result.thumbUrl || '');
	if (!imageUrl) return null;
	var credit = cleanText(result.credit, 180);
	var license = cleanText(result.license, 120);
	var creditRequired = result.creditRequired === false ? false : (result.creditRequired === true ? true : (credit ? imageCreditIsRequired({ credit: credit, license: license }) : true));
	return {
		id: cleanText(result.id, 100) || uid('webimg'),
		origin: 'web',
		source: cleanText(result.source, 60) || 'Free image library',
		sourceId: cleanText(result.sourceId, 30),
		title: cleanText(result.title, 100) || 'Free photo',
		name: cleanText(result.title, 100) || 'Free photo',
		alt: cleanText(result.title, 100) || 'Free photo',
		url: imageUrl,
		imageUrl: usableImageUrl(result.imageUrl || ''),
		thumbUrl: usableImageUrl(result.thumbUrl || ''),
		downloadUrl: usableImageUrl(result.downloadUrl || ''),
		landingUrl: safeUrl(result.landingUrl || ''),
		width: Number(result.width) || 0,
		height: Number(result.height) || 0,
		license: license,
		credit: credit,
		creditUrl: safeUrl(result.creditUrl || result.licenseUrl || result.landingUrl || ''),
		creditRequired: creditRequired
	};
}
function searchAgentImageCandidates(queries, callback, resourcesOverride) {
	var cleanQueries = [];
	var seenQueries = {};
	(Array.isArray(queries) ? queries : []).forEach(function (query) {
		var value = cleanText(query, 80);
		if (!value || seenQueries[value.toLowerCase()]) return;
		seenQueries[value.toLowerCase()] = true;
		cleanQueries.push(value);
	});
	cleanQueries = cleanQueries.slice(0, IMAGE_SEARCH_MAX_QUERIES);
	var cmsResults = searchCmsImageResources(cleanQueries, IMAGE_SEARCH_MAX_CMS_RESULTS, resourcesOverride);
	var webEnabled = imageLibraryEnabled();
	var webResultsRaw = [];
	var jobs = [];
	if (webEnabled) {
		cleanQueries.slice(0, IMAGE_SEARCH_MAX_WEB_QUERIES).forEach(function (query) {
			jobs.push(function (done) { searchWikimediaCommonsImages(query, 1, done); });
			jobs.push(function (done) { searchOpenverseImages(query, 1, done); });
		});
	}
	var finished = false;
	var waitTimer = null;
	function finish(webErrorCount) {
		if (finished) return;
		finished = true;
		if (waitTimer) clearTimeout(waitTimer);
		var candidates = [];
		var seenCandidateUrls = {};
		function addCandidate(candidate) {
			if (!candidate || !candidate.url || seenCandidateUrls[candidate.url]) return;
			seenCandidateUrls[candidate.url] = true;
			candidates.push(candidate);
		}
		cmsResults.forEach(addCandidate);
		var webAdded = 0;
		webResultsRaw.sort(function (a, b) { return (a.jobOrder - b.jobOrder) || (a.resultOrder - b.resultOrder); });
		webResultsRaw.forEach(function (entry) {
			if (webAdded >= IMAGE_SEARCH_MAX_WEB_RESULTS) return;
			var candidate = entry.candidate;
			if (!candidate || seenCandidateUrls[candidate.url]) return;
			seenCandidateUrls[candidate.url] = true;
			candidate.query = cleanQueries[entry.queryIndex] || '';
			candidates.push(candidate);
			webAdded += 1;
		});
		candidates.forEach(function (candidate, index) { candidate.candidateId = 'IMG' + (index + 1); });
		callback({
			queries: cleanQueries,
			candidates: candidates,
			cmsCount: cmsResults.length,
			webCount: webAdded,
			webErrorCount: webErrorCount || 0,
			libraryEnabled: webEnabled
		});
	}
	if (!jobs.length) { finish(0); return; }
	var remainingJobs = jobs.length;
	var webErrorCount = 0;
	waitTimer = setTimeout(function () { finish(webErrorCount); }, IMAGE_SEARCH_WEB_WAIT_MS);
	jobs.forEach(function (job, jobOrder) {
		var queryIndex = Math.floor(jobOrder / 2);
		job(function (errorCode, payload) {
			if (finished) return;
			if (errorCode || !payload) {
				webErrorCount += 1;
			} else {
				(payload.results || []).forEach(function (result, resultOrder) {
					var candidate = webImageCandidateFromResult(result);
					if (candidate) webResultsRaw.push({ candidate: candidate, jobOrder: jobOrder, resultOrder: resultOrder, queryIndex: queryIndex });
				});
			}
			remainingJobs -= 1;
			if (remainingJobs <= 0) finish(webErrorCount);
		});
	});
}
function buildImageScoutPrompt(userText, mode, resourcesOverride) {
	var format = formatById(DB.format);
	var lines = [];
	lines.push('=== IMAGE SCOUT - DECIDE IMAGE SEARCH ===');
	lines.push('You are the image scout for FlyerDirector. Decide whether this flyer request should get real photos from the CMS flyer photo library and free image libraries, and write the search queries the app will run.');
	lines.push('Return ONLY strict JSON: {"needsImages": true|false, "queries": ["..."], "reason": "..."}');
	lines.push('Rules:');
	lines.push('- Set needsImages true when a real photo improves the flyer (event, food, place, activity, product, people or mood). Set it false for text-only, purely typographic, minimal, abstract or logo-only flyers, or when the user asks for no photos.');
	lines.push('- Write 1 to 3 short simple English search queries (2 to 5 words each) that describe the photo subject, for example "watercolour painting class" or "community seminar audience". Do not include brand names unless the user asked for them.');
	lines.push('- Later edits: this search runs only when the user explicitly asks for an image or photo.');
	lines.push('- Do not produce flyer HTML, copy, captions or facts. Search terms only.');
	lines.push('');
	lines.push('Target format: ' + format.name + ' (' + format.w + ' x ' + format.h + ' px)');
	lines.push('Request mode: ' + (mode === 'first-build' ? 'first design of this page' : 'edit of the current flyer with an explicit image request') + '.');
	var scoutCmsResources = Array.isArray(resourcesOverride) ? resourcesOverride : cmsFlyerImageResources();
	var cmsNames = scoutCmsResources.slice(0, 12).map(function (resource) { return resource.title; }).filter(Boolean);
	if (cmsNames.length) lines.push('CMS flyer photos already available (search keywords may match them): ' + cmsNames.join('; '));
	lines.push('Free web image search: ' + (imageLibraryEnabled() ? 'available (Wikimedia Commons and Openverse)' : 'off on this field'));
	if (DB.flyer) lines.push('Current flyer for context: headline "' + cleanText(DB.flyer.headline, 80) + '"' + (DB.flyer.subheadline ? ', subheadline "' + cleanText(DB.flyer.subheadline, 100) + '"' : ''));
	lines.push('');
	lines.push('=== USER REQUEST ===');
	lines.push(String(userText || ''));
	lines.push('');
	lines.push('Return ONLY the JSON object with needsImages, queries and reason.');
	return lines.join('\n');
}
function parseImageSearchDecision(rawText) {
	var parsed = parseAiJson(rawText);
	var decision = { needsImages: false, queries: [], reason: '' };
	if (!parsed || typeof parsed !== 'object') return decision;
	var needsValue = parsed.needsImages;
	if (needsValue === undefined) needsValue = parsed.needs_images;
	if (needsValue === false || needsValue === 'false' || needsValue === 0 || needsValue === '0' || needsValue === 'no' || needsValue === null) return decision;
	var rawQueries = Array.isArray(parsed.queries) ? parsed.queries : (Array.isArray(parsed.searchQueries) ? parsed.searchQueries : []);
	var seen = {};
	rawQueries.forEach(function (query) {
		var value = cleanText(query, 80).replace(/^["']+|["']+$/g, '').trim();
		if (value.length < 2) return;
		var key = value.toLowerCase();
		if (seen[key]) return;
		seen[key] = true;
		decision.queries.push(value);
	});
	decision.queries = decision.queries.slice(0, IMAGE_SEARCH_MAX_QUERIES);
	decision.needsImages = decision.queries.length > 0;
	if (parsed.reason) decision.reason = cleanText(parsed.reason, 160);
	return decision;
}
function isExplicitAgentImageRequest(rawText) {
	var value = cleanText(rawText, 4000).toLowerCase();
	if (!value) return false;
	if (/\b(find|search|look(?:ing)?\s+for|get|pick|choose|attach|add|use|include|insert|replace|change|update|need|want|with)\b[^.!?\n]{0,70}\b(photos?|images?|pictures?|photographs?)\b/.test(value)) return true;
	if (/\b(photos?|images?|pictures?|photographs?)\b[^.!?\n]{0,40}\b(of|search|finder|library|sources?)\b/.test(value)) return true;
	if (/\b(folder|shared|previous|old)\s+(photos?|images?|pictures?)\b/.test(value)) return true;
	return false;
}
function agentImageSearchMode(rawText) {
	if (!rawText || isFlyerTextOnlyRequest(rawText)) return '';
	if (isExplicitAgentImageRequest(rawText)) return 'explicit';
	if (!DB.flyer && !_pendingImage && !DB.referenceTemplate) return 'first-build';
	return '';
}
function agentImageSearchAvailable(resourcesOverride) {
	var cmsResources = Array.isArray(resourcesOverride) ? resourcesOverride : cmsFlyerImageResources();
	return imageLibraryEnabled() || cmsResources.length > 0;
}
function buildImageCandidatePromptLine(candidate) {
	var parts = [candidate.candidateId, candidate.origin === 'cms' ? 'CMS flyer photo' : 'Free web photo', truncate(candidate.title || 'Photo', 80)];
	if (candidate.alt && String(candidate.alt).toLowerCase() !== String(candidate.title || '').toLowerCase()) parts.push('alt: ' + truncate(candidate.alt, 80));
	if (candidate.width && candidate.height) parts.push(candidate.width + 'x' + candidate.height);
	if (candidate.origin === 'web' && candidate.source) parts.push(candidate.source);
	if (candidate.license) parts.push(candidate.license);
	parts.push(candidate.creditRequired ? ('credit required: ' + truncate(candidate.credit || fallbackImageCreditText(candidate), 140)) : 'no credit required');
	if (/^data:/i.test(candidate.url || '') || /^mock:\/\//i.test(candidate.url || '')) parts.push('stored CMS image - use the placeholder token');
	else parts.push('url: ' + truncate(candidate.url || '', 220));
	return '- ' + parts.join(' | ');
}
function fallbackImageCreditText(candidate) {
	return cleanText(candidate.credit, 140) || cleanText(candidate.source, 60) || 'free image library';
}
function buildImageCandidatesPromptBlock(imageSearch) {
	if (!imageSearch || !Array.isArray(imageSearch.candidates) || !imageSearch.candidates.length) return '';
	var lines = [];
	lines.push('=== IMAGE SEARCH RESULTS - AI IMAGE SCOUT ===');
	lines.push('The app searched CMS flyer photos and free image libraries for this request: ' + (imageSearch.queries || []).map(function (query) { return '"' + query + '"'; }).join(', ') + '.');
	lines.push('Choose at most 2 candidates that genuinely improve the flyer. To use one, write its placeholder token exactly in freeHtml: <img src="{{IMAGE:IMG1}}" alt="...">, add its id to "selectedImages": ["IMG1"], and set "imageChoice": "IMG1" for the primary image. The app replaces the token with the verified URL and draws the required credit strip automatically.');
	lines.push('Use ONLY candidate ids listed here. Never invent an id, URL or credit. If no candidate fits, use no new photo. Prefer a fitting CMS flyer photo; use a free web photo when it fits better. Do not write credit text inside freeHtml or on images.');
	var cmsCandidates = imageSearch.candidates.filter(function (candidate) { return candidate.origin === 'cms'; });
	var webCandidates = imageSearch.candidates.filter(function (candidate) { return candidate.origin === 'web'; });
	if (cmsCandidates.length) {
		lines.push('CMS flyer resources (shared folder/application photos and photos already used in these flyers):');
		cmsCandidates.forEach(function (candidate) { lines.push(buildImageCandidatePromptLine(candidate)); });
	}
	if (webCandidates.length) {
		lines.push('Free internet resources (Wikimedia Commons and Openverse, free licences):');
		webCandidates.forEach(function (candidate) { lines.push(buildImageCandidatePromptLine(candidate)); });
	}
	lines.push('');
	return lines.join('\n');
}
function resolveAiImageSelections(parsed, candidates) {
	var result = { selected: [], primary: null };
	if (!parsed || typeof parsed !== 'object' || !Array.isArray(candidates) || !candidates.length) return result;
	var byId = {};
	var byUrl = {};
	candidates.forEach(function (candidate) {
		if (!candidate || !candidate.candidateId || !usableImageUrl(candidate.url)) return;
		byId[String(candidate.candidateId).toUpperCase()] = candidate;
		[candidate.url, candidate.imageUrl, candidate.thumbUrl, candidate.downloadUrl].forEach(function (alias) {
			if (!alias) return;
			if (!byUrl[alias]) byUrl[alias] = candidate;
			var decoded = String(alias).replace(/&amp;/g, '&');
			if (!byUrl[decoded]) byUrl[decoded] = candidate;
			var escaped = String(alias).replace(/&/g, '&amp;');
			if (!byUrl[escaped]) byUrl[escaped] = candidate;
		});
	});
	function lookupId(rawId) {
		var value = String(rawId || '').trim().replace(/^\{\{\s*|\s*\}\}$/g, '');
		var match = value.match(/(?:IMAGE\s*[:|-]?\s*)?(IMG\s*\d+)/i);
		if (!match) return null;
		return byId[match[1].replace(/\s+/g, '').toUpperCase()] || null;
	}
	var ordered = [];
	function addCandidate(candidate, asPrimary) {
		if (!candidate) return;
		var existingIndex = ordered.indexOf(candidate);
		if (asPrimary) {
			if (existingIndex > -1) ordered.splice(existingIndex, 1);
			ordered.unshift(candidate);
		} else if (existingIndex === -1) {
			ordered.push(candidate);
		}
	}
	['imageChoice', 'imageId', 'image_id', 'primaryImage', 'primary_image'].forEach(function (key) {
		var rawValue = parsed[key];
		if (rawValue && typeof rawValue === 'object') rawValue = rawValue.candidateId || rawValue.candidate_id || rawValue.id || rawValue.url;
		var candidate = lookupId(rawValue) || (typeof rawValue === 'string' ? byUrl[rawValue] : null);
		if (candidate) addCandidate(candidate, true);
	});
	var selectedList = parsed.selectedImages || parsed.selected_images || parsed.imageIds || parsed.image_ids;
	if (Array.isArray(selectedList)) {
		selectedList.forEach(function (item) {
			var rawValue = item && typeof item === 'object' ? (item.candidateId || item.candidate_id || item.id || item.url) : item;
			var candidate = lookupId(rawValue) || (typeof rawValue === 'string' ? (byUrl[rawValue] || byUrl[String(rawValue).replace(/&amp;/g, '&')]) : null);
			if (candidate) addCandidate(candidate, false);
		});
	}
	function replaceToken(rawValue) {
		if (typeof rawValue !== 'string' || rawValue.length < 4) return rawValue;
		if (rawValue.indexOf('{{') === -1 && rawValue.indexOf('fl-image:') === -1) return rawValue;
		return rawValue.replace(/\{\{\s*(?:IMAGE\s*[:|-]?\s*)?(IMG\s*\d+)\s*\}\}|\{\{\s*IMAGE\s*[:|-]\s*([A-Za-z0-9_-]+)\s*\}\}|fl-image:\s*([A-Za-z0-9_-]+)/gi, function (fullToken, plainId, namedId, typedId) {
			var candidate = lookupId(plainId || namedId || typedId);
			if (!candidate) return fullToken;
			addCandidate(candidate, false);
			return candidate.url;
		});
	}
	if (typeof parsed.freeHtml === 'string') parsed.freeHtml = replaceToken(parsed.freeHtml);
	if (parsed.freeDesign && typeof parsed.freeDesign === 'object' && typeof parsed.freeDesign.html === 'string') parsed.freeDesign.html = replaceToken(parsed.freeDesign.html);
	if (parsed.image && typeof parsed.image === 'object') {
		if (typeof parsed.image.url === 'string') {
			parsed.image.url = replaceToken(parsed.image.url);
			var imageCandidate = byUrl[parsed.image.url] || byUrl[String(parsed.image.url).replace(/&amp;/g, '&')];
			if (imageCandidate) addCandidate(imageCandidate, true);
		}
		var namedCandidate = lookupId(parsed.image.candidateId || parsed.image.candidate_id || parsed.image.id);
		if (namedCandidate) addCandidate(namedCandidate, true);
	}
	var patchHtmlSources = [];
	function resolvePatchOperationList(list) {
		if (!Array.isArray(list)) return;
		list.forEach(function (operation) {
			if (!operation || typeof operation !== 'object') return;
			if (typeof operation.html === 'string') {
				operation.html = replaceToken(operation.html);
				patchHtmlSources.push(operation.html);
			}
			if (typeof operation.src === 'string') {
				operation.src = replaceToken(operation.src);
				patchHtmlSources.push(operation.src);
			}
			if (typeof operation.text === 'string') operation.text = replaceToken(operation.text);
			if (operation.value && typeof operation.value === 'object' && typeof operation.value.url === 'string') {
				operation.value.url = replaceToken(operation.value.url);
				patchHtmlSources.push(operation.value.url);
			}
		});
	}
	resolvePatchOperationList(parsed.operations);
	resolvePatchOperationList(parsed.ops);
	if (parsed.patch && typeof parsed.patch === 'object') resolvePatchOperationList(parsed.patch.operations);
	var htmlSource = typeof parsed.freeHtml === 'string' ? parsed.freeHtml : (parsed.freeDesign && typeof parsed.freeDesign.html === 'string' ? parsed.freeDesign.html : '');
	if (patchHtmlSources.length) htmlSource = (htmlSource ? htmlSource + '\n' : '') + patchHtmlSources.join('\n');
	if (htmlSource) {
		Object.keys(byUrl).forEach(function (alias) {
			if (htmlSource.indexOf(alias) === -1) return;
			addCandidate(byUrl[alias], false);
		});
	}
	result.selected = ordered.slice(0, 2);
	result.primary = result.selected[0] || null;
	if (result.selected.length) {
		var generatedCredits = result.selected.map(function (candidate) {
			return { url: candidate.url, credit: candidate.credit, creditUrl: candidate.creditUrl || candidate.landingUrl || '', license: candidate.license, creditRequired: candidate.creditRequired !== false };
		});
		var existingCredits = Array.isArray(parsed.imageCredits) ? parsed.imageCredits : [];
		parsed.imageCredits = generatedCredits.concat(existingCredits);
		var primary = result.primary;
		var existingImage = parsed.image && typeof parsed.image === 'object' ? parsed.image : null;
		var existingImageUrl = existingImage ? safeImageUrl(existingImage.url || '') : '';
		var primaryMatchesExisting = !existingImageUrl || existingImageUrl === primary.url || byUrl[existingImageUrl] === primary;
		if (primaryMatchesExisting) {
			if (!parsed.image || typeof parsed.image !== 'object') parsed.image = {};
			parsed.image.url = primary.url;
			parsed.image.alt = cleanText(parsed.image.alt, 120) || cleanText(primary.alt || primary.title || primary.name, 120) || 'Flyer photo';
			if (primary.creditRequired !== false && primary.credit) {
				parsed.image.credit = primary.credit;
				if (primary.creditUrl || primary.landingUrl) parsed.image.sourceUrl = primary.creditUrl || primary.landingUrl;
				if (primary.license) parsed.image.license = primary.license;
				parsed.image.creditRequired = true;
			} else {
				parsed.image.creditRequired = false;
				delete parsed.image.credit;
				delete parsed.image.creditUrl;
			}
		}
	}
	return result;
}
function replaceImageUrlInSpec(spec, oldUrl, newUrl) {
	if (!spec || !oldUrl || !newUrl || oldUrl === newUrl) return;
	function replaceInHtml(htmlValue) {
		var resultHtml = String(htmlValue || '');
		if (resultHtml.indexOf(oldUrl) > -1) resultHtml = resultHtml.split(oldUrl).join(newUrl);
		var escapedOld = oldUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
		var escapedNew = newUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
		if (escapedOld !== oldUrl && resultHtml.indexOf(escapedOld) > -1) resultHtml = resultHtml.split(escapedOld).join(escapedNew);
		return resultHtml;
	}
	if (spec.image && spec.image.url === oldUrl) spec.image.url = newUrl;
	if (Array.isArray(spec.imageCredits)) spec.imageCredits.forEach(function (entry) { if (entry && entry.url === oldUrl) entry.url = newUrl; });
	if (spec.freeDesign && spec.freeDesign.html) spec.freeDesign.html = replaceInHtml(spec.freeDesign.html);
}
function materializeAgentImageCandidate(candidate, callback) {
	if (!candidate || candidate.origin !== 'web' || !imageLibraryEnabled() || typeof tool.requestFileBinary !== 'function') { callback(null, candidate); return; }
	var downloadUrls = [];
	[candidate.downloadUrl, candidate.imageUrl, candidate.thumbUrl].forEach(function (url) {
		var usable = usableImageUrl(url);
		if (!usable || isEmbeddedImageUrl(usable) || downloadUrls.indexOf(usable) > -1) return;
		downloadUrls.push(usable);
	});
	if (!downloadUrls.length) { callback(null, candidate); return; }
	var finished = false;
	function finish(updatedCandidate) { if (finished) return; finished = true; callback(null, updatedCandidate); }
	var allowBinaryUpload = String(readParamSafe('allowBinaryUpload', 'yes')) !== 'no' && typeof tool.requestUploadBinary === 'function';
	function tryDownload(index) {
		if (index >= downloadUrls.length) { finish(candidate); return; }
		var candidateUrl = downloadUrls[index];
		requestBinaryThroughCms(candidateUrl, 5600000, 30000, 'flyer-agent-image-' + candidate.candidateId + '-' + index, function (errorCode, binaryResult) {
			if (errorCode || !binaryResult) { tryDownload(index + 1); return; }
			var bytes = binaryBytesToUint8(binaryResult);
			if (!bytes || !bytes.length) { tryDownload(index + 1); return; }
			var mime = mimeFromBinaryResult(binaryResult, candidateUrl);
			if (mime === 'image/svg+xml') { tryDownload(index + 1); return; }
			var dataUrl = '';
			try { dataUrl = bytesToDataUrl(bytes, mime); } catch (e) { tryDownload(index + 1); return; }
			var updatedCandidate = Object.assign({}, candidate, { finalUrl: candidateUrl, mime: mime, storedInCms: false });
			if (!allowBinaryUpload || Math.round(dataUrl.length * 0.75) > 5000000) { finish(updatedCandidate); return; }
			var extension = mime === 'image/png' ? '.png' : (mime === 'image/webp' ? '.webp' : (mime === 'image/gif' ? '.gif' : '.jpg'));
			var fileName = (slugify(candidate.title || 'flyer-photo') || 'flyer-photo') + '-' + Date.now() + extension;
			try {
				tool.requestUploadBinary({ dataUrl: dataUrl, name: fileName, contentType: mime }, function (uploadError, uploaded) {
					if (!uploadError && uploaded && uploaded.url) {
						updatedCandidate.finalUrl = uploaded.url;
						updatedCandidate.name = fileName;
						updatedCandidate.storedInCms = true;
					}
					finish(updatedCandidate);
				});
			} catch (e) { finish(updatedCandidate); }
		});
	}
	tryDownload(0);
}
function isEmbeddedImageUrl(url) {
	return /^data:/i.test(url) || /^mock:\/\//i.test(url);
}
function materializeAgentResultImages(result, callback) {
	var selectedCandidates = result && Array.isArray(result.selectedImageCandidates) ? result.selectedImageCandidates.slice(0, 2) : [];
	if (!selectedCandidates.length) { callback(null, result); return; }
	var remaining = selectedCandidates.length;
	var updatedCandidates = selectedCandidates.slice();
	function finishAll() {
		updatedCandidates.forEach(function (updatedCandidate, index) {
			var originalCandidate = selectedCandidates[index];
			var nextUrl = updatedCandidate.finalUrl || updatedCandidate.url;
			if (result.spec && originalCandidate && originalCandidate.url && nextUrl) replaceImageUrlInSpec(result.spec, originalCandidate.url, nextUrl);
		});
		result.selectedImageCandidates = updatedCandidates;
		callback(null, result);
	}
	selectedCandidates.forEach(function (candidate, index) {
		materializeAgentImageCandidate(candidate, function (errorCode, updatedCandidate) {
			var resolvedCandidate = updatedCandidate || candidate;
			if (!resolvedCandidate.finalUrl) resolvedCandidate = Object.assign({}, resolvedCandidate, { finalUrl: resolvedCandidate.url });
			updatedCandidates[index] = resolvedCandidate;
			remaining -= 1;
			if (remaining <= 0) finishAll();
		});
	});
}
function rememberUsedImageCandidates(candidates) {
	if (!Array.isArray(candidates) || !candidates.length) return;
	var existingUrls = {};
	(DB.savedImages || []).forEach(function (item) { if (item && item.url) existingUrls[item.url] = true; });
	var sharedUrls = {};
	(_sharedScope.media || []).forEach(function (item) { if (item && item.url) sharedUrls[item.url] = true; });
	var newEntries = [];
	candidates.forEach(function (candidate) {
		if (!candidate) return;
		var finalUrl = usableImageUrl(candidate.finalUrl || candidate.url);
		if (!finalUrl) return;
		var entry = {
			id: cleanText(candidate.id, 80) || uid('img'),
			url: finalUrl,
			name: cleanText(candidate.name || candidate.title, 120) || 'Photo',
			size: Number(candidate.size) || 0,
			type: cleanText(candidate.mime || candidate.type, 60),
			at: nowIso(),
			credit: cleanText(candidate.credit, 180),
			creditUrl: safeUrl(candidate.creditUrl || candidate.landingUrl || ''),
			license: cleanText(candidate.license, 60),
			creditRequired: candidate.creditRequired === false ? false : imageCreditIsRequired(candidate),
			sourceUrl: safeUrl(candidate.landingUrl || candidate.creditUrl || ''),
			source: cleanText(candidate.source || (candidate.origin === 'cms' ? 'CMS flyer photo' : 'Free image library'), 60)
		};
		var isKnownLocalImage = !!existingUrls[finalUrl];
		var isKnownSharedImage = !!sharedUrls[finalUrl];
		if (!isKnownLocalImage && !isKnownSharedImage) {
			existingUrls[finalUrl] = true;
			newEntries.push(entry);
		}
		if (sharedScopeActive() && !isKnownSharedImage) {
			sharedUrls[finalUrl] = true;
			registerSharedScopeMedia(entry, function () {});
		}
	});
	if (newEntries.length) DB.savedImages = normalizeSavedImages(newEntries.concat(DB.savedImages || []));
}

/* ══ Agentic chat workflow: skills registry, task lists, verification and redesign ══ */
var AGENT_STEP_DELAY_MS = 60;
var AGENT_MAX_FIX_ATTEMPTS = 3;
var AGENT_REQUEST_ITEM_MAX_ATTEMPTS = 2;
var AGENT_SKILLS = [
	{ id: 'analyze_request', label: 'Request analysis', kind: 'local', description: 'Read the user request, target format, current flyer, assets and constraints; keep facts and manual free-element style changes that were not asked to change.', prompt: 'Analyze the request before changing the flyer. Preserve facts, style locks and manual free-element style changes the user did not ask to change.' },
	{ id: 'answer_request', label: 'Answer from current flyer', kind: 'ai', description: 'Explain, describe, summarize or write a prompt about the current flyer without changing the design.', prompt: 'The user wants text about the current flyer, not a design change. Use CURRENT FLYER and return action "chat" with the complete requested answer in "reply". Never return action "build", freeHtml, freeCss, freeOverrides or any updated flyer fields; never change the flyer.' },
	{ id: 'design_from_brief', label: 'New flyer design', kind: 'ai', description: 'Create a complete new HTML/CSS flyer from the brief for the current target format.', prompt: 'Create a complete new flyer for the current target format. Follow every design law, mobile readability minimum, format rule and factual safety rule. Return action "build" with complete freeHtml and freeCss, caption, hashtags and suggestions. If the request is a text-only question, explanation, summary or prompt for another AI, return action "chat" with the answer instead.' },
	{ id: 'edit_flyer', label: 'Design update', kind: 'ai', description: 'Apply only the requested change to the current HTML/CSS flyer while preserving every existing element, CSS rule, fact and manual free-element style change that was not asked to change.', prompt: 'Apply only the requested change to the current flyer. Treat CURRENT FLYER as the protected baseline: edit only the target element and required CSS rule, never rewrite or regenerate unrelated elements, layout, copy, colours or CSS. Preserve every data-fl-element-id, every freeOverrides entry and every element not named in editPlan. Return top-level editPlan with one entry per requested change and targetIds for every existing element you edit (type "add" for new elements). Keep every content element inside the visible frame. If the user asks for an explanation, summary, description or a prompt for another AI instead of a design change, return action "chat" with the answer and do not change the flyer. For an existing-flyer edit prefer action "patch" with operations from the PATCH EDIT CONTRACT; return complete freeHtml/freeCss only when a patch cannot express the change.' },
	{ id: 'free_design', label: 'Free HTML/CSS design', kind: 'ai', description: 'Create or update a free-design flyer with sanitized custom HTML/CSS, visible element IDs and freeOverrides.', prompt: 'Create or update the free HTML/CSS flyer for the user request. Return complete freeHtml and freeCss, preserve existing data-fl-element-id attributes and freeOverrides that still apply, keep the bottom credit strip clear when a credit is required, and follow every free-design rule. Make the composition creatively art-directed: avoid a generic centered single-column stack, choose a deliberate archetype, use at least two layered CSS/SVG visual devices from the SVG DESIGN MOTIFS, TEXT EFFECTS, BLOCK EFFECTS and IMAGE EFFECTS catalogs (patterns, markers, filters, symbols, geometric badges, headline effects, layered panels, photo frames and masks; give any photo a deliberate IMAGE EFFECTS treatment) and vary from recent designs while keeping text readable and non-overlapping (never duplicate a heading as a second visible text layer): every text block owns a separate layout area with at least 1.5u vertical gap, no negative-margin stacking and no line-height below 1.05 on multi-line text. If the user asks for an explanation, description, summary or a prompt for another AI instead of a design change, do not return freeHtml/freeCss - return action "chat" with the answer in "reply".' },
	{ id: 'apply_design', label: 'Safe apply', kind: 'local', description: 'Validate the AI response, preserve manual free-element style changes, update the canvas and record history.', prompt: 'Apply the validated design response to the canvas while preserving manual free-element style changes.' },
	{ id: 'verify_quality', label: 'Quality verification', kind: 'local', description: 'Run overflow, visible-area, mobile/print readability, contrast, content, text overlap, requested-item and image credit checks.', prompt: 'Run the built-in quality checks and report blocking issues before finalizing. Every content element must be fully inside the visible frame; only aria-hidden decorative layers may bleed past an edge.' },
	{ id: 'fix_issues', label: 'Targeted redesign', kind: 'ai', description: 'Fix only the verified issues (including unfinished requested items and content outside the visible frame) while preserving the rest of the design.', prompt: 'Fix only the verified issues listed in the VERIFICATION ISSUES TO FIX block and any unfinished TODO items listed in the prompt. Make the smallest layout/style change that resolves them; preserve every unrelated element, text, CSS rule, requested fact and manual free-element style change. Keep every content element inside the visible frame and return editPlan targets for every existing element you touch. Prefer action "patch" operations from the PATCH EDIT CONTRACT for existing flyers; use full freeHtml/freeCss only when a patch cannot express the fix.' },
	{ id: 'image_credit_control', label: 'Image credit control', kind: 'local', description: 'Keep a required photo credit as a tiny strip at the very bottom, never on an image or inside flyer copy.', prompt: 'The tool renders photo credits in a tiny bottom strip outside the content; never add credit text to an image caption or freeHtml.' },
	{ id: 'image_search', label: 'Image search', kind: 'local', description: 'Decide image search queries, search CMS flyer photos and free image libraries, and give fitting candidates to the designer.', prompt: 'When IMAGE SEARCH RESULTS are supplied, choose only listed candidates, use {{IMAGE:ID}} placeholders in freeHtml, set imageChoice and selectedImages, and never invent image ids or credits.' },
	{ id: 'caption_hashtags', label: 'Post message', kind: 'ai', description: 'Write a ready-to-post social caption and 4-8 hashtags from the flyer content.', prompt: 'Include a ready-to-post caption and 4-8 hashtags derived only from the flyer facts.' },
	{ id: 'finalize', label: 'Finalize and save', kind: 'local', description: 'Confirm the final checks, persist the flyer and report the result.', prompt: 'Confirm the final verification and persist the result.' }
];
var AGENT_MCP_STATUS = {
	available: false,
	requiredCmsApi: 'Parent MCP JSON-RPC bridge (tools/list + tools/call through the CMS parent)',
	note: 'No MCP server connection is available inside this iframe tool runtime, so only the built-in skills and tool.* APIs can be used.'
};
function agentSkillById(skillId) {
	var wanted = String(skillId || '');
	for (var i = 0; i < AGENT_SKILLS.length; i++) if (AGENT_SKILLS[i].id === wanted) return AGENT_SKILLS[i];
	return null;
}
function agentSkillLabel(skillId) {
	var skill = agentSkillById(skillId);
	return skill ? skill.label : cleanText(skillId, 40);
}
function agentPlanStepById(plan, stepId) {
	if (!plan || !Array.isArray(plan.steps)) return null;
	for (var i = 0; i < plan.steps.length; i++) if (plan.steps[i].id === stepId) return plan.steps[i];
	return null;
}
function isFlyerTextOnlyRequest(rawText) {
	var textValue = cleanText(rawText, 4000).toLowerCase();
	if (!textValue) return false;
	var asksForPrompt = textValue.indexOf('prompt') > -1 && (
		/\b(give|write|create|make|prepare|generate|produce|draft|build|send|need|want|show|provide)\b[^.!?\n]{0,110}\bprompt\b/.test(textValue) ||
		/\bprompt\b[^.!?\n]{0,110}\b(another\s+ai|other\s+ai|an?\s+ai|model|assistant|explain|describe|ask)\b/.test(textValue) ||
		/\bfor\s+(another|other|an?)\s+ai\b/.test(textValue) ||
		/\bto\s+ask\s+(another|other|an?)\s+ai\b/.test(textValue)
	);
	if (asksForPrompt) return true;
	var startsWithDesignChange = /^(please\s+)?(can you\s+|could you\s+|would you\s+|will you\s+)?(change|update|redesign|edit|modify|add|remove|delete|move|resize|switch|set|replace|fix|improve|convert|refit|rebuild|make\s+(the|it|this|my|a)\b|use\s+|put\s+|insert\s+|drop\s+|create\s+(a|an|the)\b|design\s+(a|an|the)\b|build\s+(a|an|the)\b)/i.test(textValue);
	if (startsWithDesignChange) return false;
	var asksForText = /^(please\s+)?(can you\s+|could you\s+|would you\s+|will you\s+|i\s+(want|need)\s+(you\s+to\s+)?|i'd\s+like\s+(you\s+to\s+)?)?(explain|describe|summari[sz]e|outline|review|critique|analyse|analyze|list\s+(all\s+)?(the\s+)?(flyer\s+)?(content|contents|details|elements|text|layers)|show\s+(me\s+)?(all\s+)?(the\s+)?(flyer\s+)?(content|contents|details|text)|tell\s+me\s+(everything|what|about)|read\s+(me\s+)?(the\s+)?flyer|give\s+me\s+(a\s+|the\s+)?(summary|description|overview|breakdown|explanation|list|all\s+(the\s+)?(content|contents|details))|what(?:'s| is| are)\s+(on|in)\s+(this|the)\s+flyer|what\s+does\s+(this|the)\s+flyer\s+say)\b/i.test(textValue);
	return asksForText;
}
function flyerContentDetailLines(spec, format) {
	var lines = [];
	function addLine(label, value) {
		var cleaned = cleanText(value, 500);
		if (cleaned) lines.push('- ' + label + ': ' + cleaned);
	}
	addLine('Target format', format.name + ' (' + format.w + ' x ' + format.h + ' px' + (format.kind === 'print' ? ' / ' + format.pw + ' x ' + format.ph + ' mm' : '') + ')');
	addLine('Design mode', 'Free HTML/CSS');
	addLine('Colour set', paletteName(spec.palette) + (spec.accent ? ' with accent ' + spec.accent : ''));
	addLine('Kicker', spec.kicker);
	addLine('Badge', spec.badge);
	addLine('Headline', spec.headline);
	addLine('Highlight', spec.highlight);
	addLine('Subheadline', spec.subheadline);
	if (Array.isArray(spec.points) && spec.points.length) addLine('Points', spec.points.map(function (point) { return cleanText(point, 80); }).filter(Boolean).join(' | '));
	if (Array.isArray(spec.facts) && spec.facts.length) addLine('Facts', spec.facts.map(function (fact) { return cleanText(fact.label, 30) + ': ' + cleanText(fact.value, 60); }).filter(Boolean).join(' | '));
	if (spec.offer && (spec.offer.label || spec.offer.value || spec.offer.note)) addLine('Offer', [spec.offer.label, spec.offer.value, spec.offer.note].filter(Boolean).join(' - '));
	if (spec.cta && (spec.cta.label || spec.cta.detail || spec.cta.url)) addLine('Call to action', [spec.cta.label, spec.cta.detail, spec.cta.url].filter(Boolean).join(' - '));
	if (Array.isArray(spec.links) && spec.links.length) addLine('Links', spec.links.map(function (link) { return cleanText(link.label, 40) + ': ' + cleanText(link.url, 120); }).filter(Boolean).join(' | '));
	if (Array.isArray(spec.contact) && spec.contact.length) addLine('Contact', spec.contact.map(function (row) { return cleanText(row.label, 30) + ': ' + cleanText(row.value, 60); }).filter(Boolean).join(' | '));
	if (spec.image && (spec.image.url || spec.image.alt)) addLine('Image', [spec.image.alt, spec.image.url, spec.image.credit ? 'credit: ' + spec.image.credit : ''].filter(Boolean).join(' - '));
	var detailLogoImages = freeDesignLogoImages(spec);
	if (detailLogoImages.length) addLine('Logo', detailLogoImages.map(function (logoItem) { return logoItem.alt || logoItem.url; }).filter(Boolean).join(' | '));
	addLine('Footer', spec.footer);
	addLine('Post message caption', spec.caption);
	if (Array.isArray(spec.hashtags) && spec.hashtags.length) addLine('Hashtags', spec.hashtags.map(function (tag) { return '#' + String(tag).replace(/^#+/, ''); }).join(' '));
	if (spec.freeDesign && spec.freeDesign.html) {
		try {
			var detached = document.createElement('div');
			detached.innerHTML = sanitizeFreeHtml(spec.freeDesign.html);
			var visibleText = cleanText(detached.textContent || '', 900);
			if (visibleText) addLine('Visible text in the HTML design', visibleText);
		} catch (e) {}
	}
	return lines;
}
function buildLocalFlyerTextReply(userText, spec, formatId) {
	if (!spec) return 'There is no flyer on the canvas yet. Design a flyer first, then ask again for its details or a prompt.';
	var format = formatById(formatId || DB.format);
	var wantsPrompt = /\bprompt\b/i.test(String(userText || ''));
	var lines = [];
	if (wantsPrompt) {
		lines.push('Use this complete prompt with another AI to explain, recreate or continue this flyer. It contains all content details from the current design:');
	} else {
		lines.push('Here are all the content and design details of the current flyer:');
	}
	lines.push('');
	lines = lines.concat(flyerContentDetailLines(spec, format));
	if (wantsPrompt) {
		lines.push('');
		lines.push('Task for the other AI: work with this flyer using these exact details. Keep every fact, date, price, venue, name, link and contact exactly as written; do not invent new details. Return the flyer update or answer requested by the user.');
	}
	return lines.join('\n').slice(0, 3600);
}
function createAgentPlan(userText, displayText, scopedEditPlan) {
	var requestText = cleanText(displayText || userText, 220) || 'Design update';
	var hasFlyer = !!DB.flyer;
	var hasScopePlan = !!(scopedEditPlan && Array.isArray(scopedEditPlan.targets) && scopedEditPlan.targets.length);
	var textOnlyRequest = !hasScopePlan && hasFlyer && isFlyerTextOnlyRequest(userText);
	var designSkillId = textOnlyRequest ? 'answer_request' : (hasFlyer ? 'edit_flyer' : 'free_design');
	var isWebPageImportRequest = /^WEB PAGE FLYER IMPORT/i.test(String(userText || ''));
	var globalDesignRequest = hasFlyer && !textOnlyRequest && isGlobalFlyerDesignRequest(userText, []);
	var requestedItems = (hasFlyer && !textOnlyRequest && !isWebPageImportRequest && !globalDesignRequest && !hasScopePlan) ? splitRequestedChangeItems(userText) : [];
	var multiRequest = requestedItems.length > 1;
	if (!multiRequest) requestedItems = [];
	var designStepTitle = textOnlyRequest
		? 'Answer from the current flyer without changing it'
		: (hasScopePlan ? ('Apply the approved scope to ' + scopedEditPlan.targets.length + ' block' + (scopedEditPlan.targets.length === 1 ? '' : 's')) : (multiRequest ? ('Complete ' + requestedItems.length + ' requested changes') : (hasFlyer ? 'Update the free HTML/CSS design' : 'Design the free HTML/CSS flyer')));
	var verifyStepTitle = textOnlyRequest ? 'Check the answer against the flyer' : (hasScopePlan ? 'Verify only the approved blocks changed' : (multiRequest ? 'Verify every requested change' : 'Verify fit, readability and content'));
	var plan = {
		id: uid('agent'),
		at: nowIso(),
		goal: requestText,
		status: 'pending',
		intent: textOnlyRequest ? 'text' : 'design',
		textOnly: textOnlyRequest,
		designSkill: designSkillId,
		multiRequest: multiRequest,
		requestItems: requestedItems,
		scopedEditId: hasScopePlan ? scopedEditPlan.id : '',
		scopedTargetIds: hasScopePlan ? scopedEditPlan.targets.map(function (target) { return target.elementId; }) : [],
		steps: []
	};
	function addStep(stepId, title, description, skillId) {
		plan.steps.push({ id: stepId, title: title, description: description, skill: skillId, status: 'pending', detail: '' });
	}
	addStep('analyze', textOnlyRequest ? 'Read the request and the current flyer content' : 'Analyze request and context', textOnlyRequest ? 'Understand what text the user wants and read the current flyer content to answer accurately.' : (hasFlyer ? 'Read the current flyer, target format and requested change.' : 'Read the brief, target format, brand profile and available assets.'), 'analyze_request');
	addStep('design', designStepTitle, textOnlyRequest ? 'Use the answer_request skill to write the requested answer without editing the flyer.' : (multiRequest ? 'Complete every requested change from the TODO list one by one, applying and checking each one while preserving the rest of the design.' : 'Use the edit or free HTML/CSS skill to apply only the requested change and preserve the rest of the flyer.'), designSkillId);
	addStep('apply', textOnlyRequest ? 'Keep the current design unchanged' : 'Apply design safely', textOnlyRequest ? 'Text-only requests never apply a new design; the current flyer stays untouched.' : 'Validate the AI response, protect manual overrides and update the canvas and history.', 'apply_design');
	addStep('verify', verifyStepTitle, textOnlyRequest ? 'Confirm the answer reflects the current flyer content and no design change was applied.' : (multiRequest ? 'Run local checks plus visible-area checks and confirm every requested TODO item actually changed the design.' : 'Run local checks for overflow, visible area, text size, contrast, content and image credits.'), 'verify_quality');
	addStep('redesign', textOnlyRequest ? 'Redesign only for design changes' : 'Redesign if verification finds issues', textOnlyRequest ? 'Not used for text-only requests; the design must stay exactly as it is.' : 'Run up to 3 targeted fix attempts when verification finds blocking issues, then finish with a review note if issues remain.', 'fix_issues');
	addStep('finalize', textOnlyRequest ? 'Finish and save the chat reply' : 'Finalize and save', textOnlyRequest ? 'Save the reply and leave the flyer unchanged.' : 'Confirm the final checks, persist the flyer and report the result.', 'finalize');
	return plan;
}
function appendAgentPlanMessage(plan) {
	var message = {
		role: 'ai',
		text: 'Design plan: ' + (plan.goal || 'Design update'),
		time: nowIso(),
		userId: 'ai',
		userName: 'FlyerDirector',
		kind: 'agent-plan',
		suggestions: [],
		meta: { agentPlan: plan }
	};
	CHAT.messages.push(message);
	return message;
}
function rerunPromptButtonHtml() {
	var disabled = (_aiBusy || _agentRunActive) ? ' disabled' : '';
	return '<button type="button" class="fl-retry-btn" data-chat-act="rerun-latest"' + disabled + ' title="Run the latest prompt again"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 12a9 9 0 1 0 3-6.7"></path><path d="M3 4v5h5"></path></svg><span>Re-run latest prompt</span></button>';
}
function agentPlanMessageHtml(plan, options) {
	var steps = plan && Array.isArray(plan.steps) ? plan.steps : [];
	var finishedCount = steps.filter(function (step) { return step.status === 'done' || step.status === 'skipped' || step.status === 'warning'; }).length;
	var status = plan && plan.status ? plan.status : 'pending';
	var statusText = status === 'completed' ? (plan.note ? 'Completed with notes' : 'Completed') : (status === 'needs-input' ? 'Needs your input' : (status === 'failed' ? 'Stopped' : (status === 'running' ? 'Working through the steps' : 'Ready')));
	var icons = { pending: '○', running: '●', done: '✓', warning: '!', failed: '✕', skipped: '–' };
	var requestItems = plan && Array.isArray(plan.requestItems) ? plan.requestItems : [];
	var verifiedItems = requestItems.filter(function (item) { return item && item.status === 'done'; }).length;
	var countText = finishedCount + '/' + steps.length + ' steps' + (requestItems.length > 1 ? ' · ' + verifiedItems + '/' + requestItems.length + ' changes' : '');
	var html = '<div class="fl-msg fl-msg-ai fl-agent-plan" data-agent-plan-status="' + escAttr(status) + '">';
	html += '<div class="fl-agent-plan-head"><span class="fl-agent-plan-badge">Agent task list</span><span class="fl-agent-plan-count">' + countText + '</span><span class="fl-agent-plan-status">' + esc(statusText) + '</span></div>';
	html += '<div class="fl-agent-plan-goal">' + esc((plan && plan.goal) || 'Design update') + '</div>';
	if (requestItems.length > 1) {
		html += '<div class="fl-agent-todos" aria-label="Requested changes to complete">';
		html += '<div class="fl-agent-todos-head"><span>Requested changes</span><span class="fl-agent-todo-count">' + verifiedItems + '/' + requestItems.length + ' verified</span></div>';
		requestItems.forEach(function (item, index) {
			var itemStatus = item.status || 'pending';
			var itemIcon = icons[itemStatus] || '○';
			html += '<div class="fl-agent-todo is-' + escAttr(itemStatus) + '" data-agent-item="' + escAttr(item.id || ('item-' + (index + 1))) + '" data-agent-item-status="' + escAttr(itemStatus) + '">' +
				'<span class="fl-agent-todo-mark" aria-hidden="true">' + itemIcon + '</span>' +
				'<span class="fl-agent-todo-body"><span class="fl-agent-todo-title">' + esc(item.text || item.label || 'Change') + '</span>' +
				(item.detail ? '<span class="fl-agent-todo-detail">' + esc(item.detail) + '</span>' : '') +
				'</span></div>';
		});
		html += '</div>';
	}
	html += '<ol class="fl-agent-steps">';
	steps.forEach(function (step, index) {
		var stepStatus = step.status || 'pending';
		var icon = icons[stepStatus] || '○';
		html += '<li class="fl-agent-step is-' + escAttr(stepStatus) + '" data-agent-step="' + escAttr(step.id || ('step-' + index)) + '" title="' + escAttr(step.description || '') + '">' +
			'<span class="fl-agent-step-mark" aria-hidden="true">' + icon + '</span>' +
			'<span class="fl-agent-step-content">' +
			'<span class="fl-agent-step-title">' + esc(step.title || 'Step') + '</span>' +
			'<span class="fl-agent-step-skill">' + esc(agentSkillLabel(step.skill)) + '</span>' +
			(step.detail ? '<span class="fl-agent-step-detail">' + esc(step.detail) + '</span>' : '') +
			'</span></li>';
	});
	html += '</ol>';
	if (plan && plan.note) html += '<div class="fl-agent-plan-note">' + esc(plan.note) + '</div>';
	if (options && options.showRetry) html += '<div class="fl-agent-plan-retry">' + rerunPromptButtonHtml() + '</div>';
	html += '</div>';
	return html;
}
function buildAgentSkillsText() {
	return AGENT_SKILLS.map(function (skill) {
		return '- ' + skill.id + ' (' + skill.label + ', ' + skill.kind + '): ' + skill.description;
	}).join('\n');
}
function buildAgentPromptBlock(agent) {
	if (!agent) return '';
	var lines = [];
	lines.push('=== AGENT WORKFLOW (multi-step flyer agent) ===');
	if (agent.textOnly) {
		lines.push('You are executing one step of a multi-step flyer assistant. This request is TEXT-ONLY: explain, describe or write the requested text about the current flyer without changing the design. Return only the normal final JSON response {"action":"chat","reply":"<the full requested text>"}. Never return action "build", headline, palette, freeHtml, freeCss, freeOverrides or any updated flyer fields.');
		lines.push('TEXT-ONLY GUARD: the current flyer must stay exactly as it is. Do not redesign, rewrite, re-apply or re-render it.');
	} else {
		lines.push('You are executing one step of a multi-step flyer agent. Follow the active skill below. Return only the normal final JSON response from the flyer contract (action "build" with the complete flyer spec, or "chat"/"clarify" when needed). Never output the task list, skill names or planning JSON as the response.');
	}
	if (agent.plan && Array.isArray(agent.plan.steps) && agent.plan.steps.length) {
		lines.push('Task list prepared for this request:');
		agent.plan.steps.forEach(function (step, index) {
			lines.push((index + 1) + '. [' + (step.status || 'pending') + '] ' + step.title + ' (skill: ' + step.skill + ')');
		});
	}
	if (agent.plan && Array.isArray(agent.plan.requestItems) && agent.plan.requestItems.length) {
		lines.push('');
		lines.push('=== REQUESTED CHANGE TODO LIST ===');
		agent.plan.requestItems.forEach(function (item, index) {
			lines.push((index + 1) + '. [' + (item.status || 'pending') + '] ' + (item.id || ('item-' + (index + 1))) + ': ' + (item.text || ''));
		});
	}
	if (agent.pendingRequestItems && agent.pendingRequestItems.length) {
		lines.push('');
		lines.push('=== REQUESTED ITEMS STILL MISSING - COMPLETE ALL OF THEM ===');
		agent.pendingRequestItems.forEach(function (item, index) {
			lines.push((index + 1) + '. ' + item.id + ': ' + item.text + (item.detail ? ' (' + item.detail + ')' : ''));
		});
	}
	if (agent.patchFeedback) {
		lines.push('');
		lines.push('=== PREVIOUS PATCH FAILED VALIDATION ===');
		lines.push(String(agent.patchFeedback));
		lines.push('Return a corrected action "patch" response using only supported operations and existing data-fl-element-id targets, or a complete action "build" response with freeHtml/freeCss if a patch cannot express the change.');
	}
	if (agent.requestItem) {
		lines.push('');
		lines.push('=== CURRENT TODO ITEM ' + ((agent.itemIndex || 0) + 1) + ' OF ' + (agent.itemCount || 1) + ' ===');
		lines.push('Item ID: ' + agent.requestItem.id);
		lines.push('Requested change: ' + agent.requestItem.text);
		lines.push('Apply ONLY this single requested change now. Do not redo or undo other completed items and do not change anything outside this item. Preserve every unrelated element, CSS rule and request. Prefer action "patch" with operations from the PATCH EDIT CONTRACT; return complete freeHtml/freeCss only when a patch cannot express the change. Return top-level editPlan with the targetIds you change (type "add" for new elements) and itemResult {"itemId":"' + agent.requestItem.id + '","status":"done","evidence":"what changed"} in the JSON response.');
		if (agent.itemAttempt && agent.itemAttempt > 1) {
			lines.push('');
			lines.push('=== PREVIOUS ATTEMPT FOR THIS ITEM FAILED VERIFICATION ===');
			lines.push((agent.itemFeedback || 'The previous reply did not visibly change the design for this item.') + ' You must complete this specific item now and return itemResult with status "done".');
		}
	}
	lines.push('');
	lines.push('=== AGENT SKILLS AVAILABLE ===');
	lines.push(buildAgentSkillsText());
	lines.push('');
	if (agent.activeSkill) {
		lines.push('=== ACTIVE SKILL: ' + agent.activeSkill.id + ' - ' + agent.activeSkill.label + ' ===');
		lines.push(agent.activeSkill.prompt);
		lines.push('');
	}
	if (agent.verification && agent.verification.issues && agent.verification.issues.length) {
		lines.push('=== VERIFICATION ISSUES TO FIX ===');
		if (agent.fixAttempt) lines.push('Fix attempt ' + agent.fixAttempt + ' of ' + (agent.maxFixAttempts || AGENT_MAX_FIX_ATTEMPTS) + '. Keep the complete flyer and resolve every issue listed below.');
		agent.verification.issues.forEach(function (issue) { lines.push('- ' + issue); });
		lines.push('Resolve every issue above in the complete updated flyer spec while keeping all requested facts, style/palette locks and manual overrides that are not part of an issue. For text overlaps, fix the layout spacing, line-height, font size or element positions so text areas do not collide.');
		lines.push('');
	}
	lines.push('MCP / external tools: ' + AGENT_MCP_STATUS.note + ' Use only the active skill and the supplied flyer context; never claim an external tool or MCP result.');
	return lines.join('\n');
}
function collectAgentBlockingIssues(checks) {
	var issues = [];
	(checks || []).forEach(function (check) {
		if (!check) return;
		if (check.level === 'bad') { issues.push(check.text); return; }
		if (check.level !== 'warn') return;
		if (/Content is taller than the frame|Text overlaps|Smallest text is about|Smallest print text is about|Photo licence requires a credit line|Photo has no alt text|Colour contrast is low|Text colour contrast on .* is low/i.test(check.text)) issues.push(check.text);
	});
	return issues;
}
function runAgentVerification(spec, format) {
	var checks = [];
	try { if (typeof measureFlyerOverflow === 'function') measureFlyerOverflow(); } catch (e) {}
	try { if (typeof measureFlyerVisibleArea === 'function') measureFlyerVisibleArea(); } catch (e) {}
	try { if (typeof measureFlyerReadability === 'function') measureFlyerReadability(); } catch (e) {}
	try { if (typeof measureFlyerTextOverlap === 'function') measureFlyerTextOverlap(); } catch (e) {}
	try { if (typeof measureOverrideContrast === 'function') measureOverrideContrast(); } catch (e) {}
	try { checks = runFlyerChecks(spec, format || formatById(DB.format)); } catch (e) { checks = []; }
	var passed = 0;
	var warnings = [];
	checks.forEach(function (check) {
		if (check.level === 'ok') passed++;
		else if (check.level === 'warn') warnings.push(check.text);
	});
	var issues = collectAgentBlockingIssues(checks);
	return { checks: checks, issues: issues, warnings: warnings, passed: passed, total: checks.length, ok: issues.length === 0 };
}
function beginAgentRun(plan, rawText, displayText, runOptions) {
	if (!plan) { setAiBusy(false); return; }
	_agentRunActive = true;
	_agentRunToken += 1;
	var runToken = _agentRunToken;
	var activeScopePlan = runOptions && runOptions.scopedEditPlan ? runOptions.scopedEditPlan : null;
	var scopeBaselineSpec = activeScopePlan && DB.flyer ? JSON.parse(JSON.stringify(DB.flyer)) : null;
	var currentSpec = null;
	var currentResult = null;
	var verification = null;
	var imageSearchContext = null;
	var redesignAttempts = 0;
	var multiRequestItems = (plan.requestItems && plan.requestItems.length > 1) ? plan.requestItems : null;
	if (activeScopePlan) multiRequestItems = null;
	var multiRequestApplied = false;
	var designBaselineSpec = DB.flyer ? JSON.parse(JSON.stringify(DB.flyer)) : null;
	var designAttempts = 0;
	var lastDesignPatchError = '';
	var fixPatchFeedback = '';

	function runStillActive() { return runToken === _agentRunToken && _agentRunActive; }
	function markStep(stepId, status, detail) {
		var step = agentPlanStepById(plan, stepId);
		if (!step) return;
		step.status = status;
		if (detail !== undefined) step.detail = detail;
		renderChat();
	}
	function skipPendingSteps(detail) {
		plan.steps.forEach(function (step) {
			if (step.status === 'pending') { step.status = 'skipped'; step.detail = detail || 'Not needed.'; }
		});
	}
	function pendingRequestItemsForPrompt() {
		if (!multiRequestItems) return [];
		return multiRequestItems.filter(function (item) { return item.status !== 'done'; }).map(function (item) {
			return { id: item.id, text: item.text, detail: item.detail || '' };
		});
	}
	function finishAgent(status, note) {
		if (!runStillActive()) return;
		plan.status = status;
		plan.note = note || '';
		plan.finishedAt = nowIso();
		_agentRunActive = false;
		setAiBusy(false);
		saveCurrentSession();
		persist();
		renderChat();
		lockUI(_readOnly);
	}
	function failAgent(stepId, message) {
		if (!runStillActive()) return;
		markStep(stepId, 'failed', message);
		skipPendingSteps('Stopped after a failure.');
		appendAiMessage({ text: message, kind: 'error', isError: true, suggestions: [] });
		finishAgent('failed', message);
	}
	function scheduleStep(fn) {
		setTimeout(function () { if (runStillActive()) fn(); }, AGENT_STEP_DELAY_MS);
	}
	function runAnalyzeStep() {
		if (activeScopePlan) {
			var scopeTargetLabel = activeScopePlan.targets.map(function (target) { return target.elementId; }).join(', ');
			markStep('analyze', 'done', 'Scope confirmed for ' + activeScopePlan.targets.length + ' target block' + (activeScopePlan.targets.length === 1 ? '' : 's') + ': ' + scopeTargetLabel + '.');
			runDesignStep();
			return;
		}
		var hasFlyer = !!DB.flyer;
		var baseDetail = hasFlyer ? 'Current flyer, requested change and constraints understood.' : 'Brief, target format and available assets understood.';
		var searchMode = plan.textOnly ? '' : agentImageSearchMode(rawText);
		var availableCmsResources = searchMode ? cmsFlyerImageResources() : [];
		if (!searchMode || !agentImageSearchAvailable(availableCmsResources)) {
			markStep('analyze', 'done', baseDetail);
			runDesignStep();
			return;
		}
		markStep('analyze', 'running', 'Deciding what images to search in CMS flyer photos and free image libraries...');
		setAiBusy(true, 'Step 1/6: Deciding what images to search...');
		var scoutPrompt = buildImageScoutPrompt(rawText, searchMode, availableCmsResources);
		callFlyerAi(scoutPrompt, function (err, responseText) {
			if (!runStillActive()) return;
			if (err && !responseText) {
				markStep('analyze', 'done', baseDetail + ' Image search was unavailable - continuing without new photos.');
				runDesignStep();
				return;
			}
			var decision = parseImageSearchDecision(responseText);
			if (!decision.needsImages) {
				markStep('analyze', 'done', baseDetail);
				runDesignStep();
				return;
			}
			var queryLabel = decision.queries.map(function (query) { return '"' + query + '"'; }).join(', ');
			markStep('analyze', 'running', 'Searching CMS flyer photos and free image libraries for ' + truncate(queryLabel, 110) + '...');
			setAiBusy(true, 'Step 1/6: Searching images...');
			searchAgentImageCandidates(decision.queries, function (searchInfo) {
				if (!runStillActive()) return;
				imageSearchContext = { queries: searchInfo.queries, candidates: searchInfo.candidates, cmsCount: searchInfo.cmsCount, webCount: searchInfo.webCount };
				plan.imageSearch = { queries: searchInfo.queries.slice(), cmsCount: searchInfo.cmsCount, webCount: searchInfo.webCount };
				var imageDetail = searchInfo.candidates.length
					? ' Found ' + searchInfo.candidates.length + ' image candidate' + (searchInfo.candidates.length === 1 ? '' : 's') + ' (' + searchInfo.cmsCount + ' CMS, ' + searchInfo.webCount + ' free web).'
					: ' No matching photos found; continuing without new photos.';
				markStep('analyze', 'done', baseDetail + imageDetail);
				runDesignStep();
			}, availableCmsResources);
		});
	}
	function runDesignStep() {
		if (multiRequestItems) { runMultiRequestDesignStep(); return; }
		designAttempts += 1;
		var designSkill = agentSkillById(plan.designSkill) || agentSkillById(plan.textOnly ? 'answer_request' : (DB.flyer ? 'edit_flyer' : 'design_from_brief'));
		markStep('design', designAttempts > 1 ? 'running' : 'running', (designAttempts > 1 ? 'Retrying with patch feedback - using ' : 'Using ') + designSkill.label + '...');
		setAiBusy(true, 'Step 2/6: ' + (designAttempts > 1 ? 'Retrying ' : '') + designSkill.label + '...');
		var designAgent = { plan: plan, activeSkill: designSkill, textOnly: !!plan.textOnly };
		if (lastDesignPatchError) designAgent.patchFeedback = lastDesignPatchError;
		var designPrompt = buildAiPrompt(rawText, { agent: designAgent, imageSearch: imageSearchContext, scopedEditPlan: activeScopePlan });
		callFlyerAi(designPrompt, function (err, responseText) {
			if (!runStillActive()) return;
			if (err && !responseText) { failAgent('design', 'The AI request failed: ' + err); return; }
			var result = interpretAiResponse(responseText, DB.format, { imageCandidates: imageSearchContext ? imageSearchContext.candidates : null, scopedEditPlan: activeScopePlan });
			if (result.action === 'patch-error') {
				var designPatchErrorText = result.error || result.reply || 'The patch could not be applied.';
				if (designAttempts < 2) {
					lastDesignPatchError = 'Patch validation error: ' + truncate(designPatchErrorText, 160);
					markStep('design', 'running', 'Retrying after patch validation error - ' + truncate(designPatchErrorText, 70));
					setAiBusy(true, 'Step 2/6: Retrying after patch validation error...');
					scheduleStep(runDesignStep);
					return;
				}
				failAgent('design', 'The AI patch could not be applied: ' + truncate(designPatchErrorText, 160));
				return;
			}
			if (plan.textOnly) {
				var textOnlyReply = (result.action === 'chat' || result.action === 'clarify') ? cleanMultilineText(result.reply || '', 3600) : '';
				var usedLocalFallback = !textOnlyReply || result.action === 'build';
				if (usedLocalFallback) textOnlyReply = buildLocalFlyerTextReply(rawText, DB.flyer, DB.format);
				markStep('design', 'done', usedLocalFallback ? 'Answered from the current flyer details without changing the design.' : 'Answered the text request without changing the design.');
				markStep('apply', 'skipped', 'Text-only request - the flyer was not changed.');
				markStep('verify', 'skipped', 'No design change to verify.');
				markStep('redesign', 'skipped', 'No redesign needed for a text-only request.');
				markStep('finalize', 'done', 'Completed - the flyer was not changed.');
				appendAiMessage({ text: textOnlyReply, kind: result.action === 'clarify' && !usedLocalFallback ? 'clarify' : 'chat', suggestions: [] });
				finishAgent('completed', '');
				return;
			}
			if (result.action !== 'build' || !result.spec) {
				markStep('design', 'done', result.action === 'clarify' ? 'The AI needs one detail from you.' : 'The AI replied with a text message.');
				skipPendingSteps('Not needed for a text reply.');
				appendAiMessage({ text: result.reply || 'OK.', kind: result.action === 'clarify' ? 'clarify' : 'chat', suggestions: result.suggestions || [] });
				finishAgent(result.action === 'clarify' ? 'needs-input' : 'completed', result.action === 'clarify' ? 'Waiting for your answer.' : '');
				return;
			}
			materializeAgentResultImages(result, function (materializeError, preparedResult) {
				if (!runStillActive()) return;
				var usableResult = preparedResult || result;
				currentSpec = usableResult.spec;
				currentResult = usableResult;
				var chosenImageCount = Array.isArray(usableResult.selectedImageCandidates) ? usableResult.selectedImageCandidates.length : 0;
				var designDetail = 'HTML/CSS design drafted.' + (chosenImageCount ? ' Selected ' + chosenImageCount + ' searched photo' + (chosenImageCount === 1 ? '' : 's') + '.' : '');
				markStep('design', 'done', designDetail);
				scheduleStep(runApplyStep);
			});
		});
	}
	function runMultiRequestDesignStep() {
		var designSkill = agentSkillById('edit_flyer') || agentSkillById('design_from_brief');
		var itemIndex = 0;
		function doneItemCount() { return multiRequestItems.filter(function (item) { return item.status === 'done'; }).length; }
		function allItemsDone() { return doneItemCount() === multiRequestItems.length; }
		function finishAfterMultiDesign() {
			currentSpec = DB.flyer;
			currentResult = { summary: 'Updated ' + doneItemCount() + ' of ' + multiRequestItems.length + ' requested changes.', suggestions: [], remember: null, editPlan: [] };
			multiRequestApplied = true;
			scheduleStep(runApplyStep);
		}
		function finishMultiDesignStep() {
			if (allItemsDone()) {
				markStep('design', 'done', 'Completed and verified all ' + multiRequestItems.length + ' requested changes.');
			} else {
				var remaining = multiRequestItems.filter(function (item) { return item.status !== 'done'; });
				markStep('design', 'warning', 'Completed ' + doneItemCount() + ' of ' + multiRequestItems.length + ' requested changes; ' + remaining.length + ' still need a fix.');
			}
			finishAfterMultiDesign();
		}
		function processNextItem() {
			if (!runStillActive()) return;
			if (itemIndex >= multiRequestItems.length) { finishMultiDesignStep(); return; }
			var item = multiRequestItems[itemIndex];
			if (item.status === 'done') { itemIndex += 1; scheduleStep(processNextItem); return; }
			attemptItem(1);
		}
		function handleAttemptFailure(failureDetail, attemptNumber) {
			if (!runStillActive()) return;
			var item = multiRequestItems[itemIndex];
			if (attemptNumber < AGENT_REQUEST_ITEM_MAX_ATTEMPTS) {
				item.detail = truncate(failureDetail || 'Not verified yet.', 120);
				renderChat();
				scheduleStep(function () { attemptItem(attemptNumber + 1); });
				return;
			}
			item.status = 'failed';
			item.detail = truncate('Not verified: ' + (failureDetail || 'the design did not change for this item.'), 140);
			renderChat();
			itemIndex += 1;
			scheduleStep(processNextItem);
		}
		function attemptItem(attemptNumber) {
			if (!runStillActive()) return;
			var item = multiRequestItems[itemIndex];
			var itemPosition = itemIndex + 1;
			var baselineBeforeItem = DB.flyer ? JSON.parse(JSON.stringify(DB.flyer)) : null;
			var priorFailure = item.detail || '';
			item.status = 'running';
			item.detail = attemptNumber > 1 ? ('Retrying after verification: ' + truncate(priorFailure || 'the previous attempt did not change the design', 70)) : 'Applying this requested change...';
			renderChat();
			markStep('design', 'running', 'Change ' + itemPosition + '/' + multiRequestItems.length + ': ' + truncate(item.text, 62));
			setAiBusy(true, 'Step 2/6: Change ' + itemPosition + '/' + multiRequestItems.length + '...');
			var requestAgent = {
				plan: plan, activeSkill: designSkill, textOnly: false,
				requestItem: item, itemIndex: itemIndex, itemCount: multiRequestItems.length,
				itemAttempt: attemptNumber, itemFeedback: attemptNumber > 1 ? priorFailure : ''
			};
			var itemPrompt = buildAiPrompt(item.text, { agent: requestAgent, imageSearch: imageSearchContext });
			callFlyerAi(itemPrompt, function (err, responseText) {
				if (!runStillActive()) return;
				if (err && !responseText) {
					handleAttemptFailure('The AI request failed: ' + truncate(err, 80), attemptNumber);
					return;
				}
				var result = interpretAiResponse(responseText, DB.format, { imageCandidates: imageSearchContext ? imageSearchContext.candidates : null, scopedEditPlan: activeScopePlan });
				if (result.action !== 'build' || !result.spec) {
					var itemFailureMessage = result.action === 'clarify' ? 'The AI asked a question instead of making the change.' : (result.action === 'patch-error' ? ('Patch validation failed: ' + truncate(result.error || result.reply || 'invalid patch', 120)) : 'The AI did not return a flyer change for this item.');
					handleAttemptFailure(itemFailureMessage, attemptNumber);
					return;
				}
				materializeAgentResultImages(result, function (materializeError, preparedResult) {
					if (!runStillActive()) return;
					var usableResult = preparedResult || result;
					if (!usableResult || usableResult.action !== 'build' || !usableResult.spec) {
						handleAttemptFailure('The AI reply could not be applied.', attemptNumber);
						return;
					}
					try {
						applyFlyerBuild(usableResult.spec, usableResult.summary || ('Updated: ' + item.text), usableResult.suggestions, usableResult.remember, {
							deferSessionSave: true, deferPersist: true,
							selectedImageCandidates: usableResult.selectedImageCandidates || [],
							designPreservation: usableResult.patchApplied ? null : { previousSpec: baselineBeforeItem, userText: item.text, editPlan: usableResult.editPlan || [], requestItemId: item.id }
						});
					} catch (applyError) {
						handleAttemptFailure('The change could not be applied: ' + truncate(applyError && applyError.message ? applyError.message : 'unknown error', 80), attemptNumber);
						return;
					}
					var itemResult = usableResult.itemResult;
					var verificationPassed = requestItemWasVerified(item, baselineBeforeItem, DB.flyer, usableResult);
					if (verificationPassed && (!itemResult || !itemResult.itemId || itemResult.itemId === item.id)) {
						item.status = 'done';
						item.detail = cleanText((itemResult && itemResult.evidence) || usableResult.summary || 'Applied and verified.', 130);
						renderChat();
						itemIndex += 1;
						scheduleStep(processNextItem);
						return;
					}
					var failureDetail = (itemResult && itemResult.evidence) ? itemResult.evidence : 'The design did not visibly change for this item.';
					if (itemResult && (itemResult.status === 'failed' || itemResult.status === 'skipped' || itemResult.status === 'warning') && !itemResult.evidence) failureDetail = 'The AI reported this item as not completed.';
					handleAttemptFailure(failureDetail, attemptNumber);
				});
			});
		}
		processNextItem();
	}
	function runApplyStep() {
		if (multiRequestApplied) {
			var doneCount = multiRequestItems.filter(function (item) { return item.status === 'done'; }).length;
			markStep('apply', 'done', 'Applied ' + doneCount + '/' + multiRequestItems.length + ' requested changes with existing design protection.');
			scheduleStep(runVerifyStep);
			return;
		}
		markStep('apply', 'running', 'Validating the response, protecting overrides and updating the canvas...');
		setAiBusy(true, 'Step 3/6: Applying the design safely...');
		var applyStats = null;
		try {
			var applyOptions = {
				deferSessionSave: true, deferPersist: true,
				selectedImageCandidates: currentResult.selectedImageCandidates || [],
				designPreservation: currentResult.patchApplied ? null : { previousSpec: designBaselineSpec, userText: rawText, editPlan: currentResult.editPlan || [] }
			};
			applyStats = applyFlyerBuild(currentSpec, currentResult.summary, currentResult.suggestions, currentResult.remember, applyOptions);
			currentSpec = DB.flyer;
		} catch (e) {
			failAgent('apply', 'Could not apply the design: ' + (e && e.message ? e.message : 'unknown error'));
			return;
		}
		var applyDetail = 'Applied to the canvas with manual overrides protected.';
		if (currentResult && currentResult.patchApplied) {
			var patchOperationCount = currentResult.patchMeta && currentResult.patchMeta.operationCount ? currentResult.patchMeta.operationCount : 0;
			applyDetail = 'Applied ' + patchOperationCount + ' patch operation' + (patchOperationCount === 1 ? '' : 's') + ' to the active flyer only.';
		} else if (applyStats && applyStats.applied) {
			applyDetail = 'Applied with surgical design protection';
			if (applyStats.restoredElements) applyDetail += ' (' + applyStats.restoredElements + ' untouched element' + (applyStats.restoredElements === 1 ? '' : 's') + ' kept)';
			applyDetail += '.';
		} else if (applyStats && applyStats.globalRequest) {
			applyDetail = 'Applied to the canvas for the full redesign requested.';
		}
		markStep('apply', 'done', applyDetail);
		scheduleStep(function () { runVerifyStep(); });
	}
	function runVerifyStep() {
		markStep('verify', 'running', redesignAttempts ? 'Re-checking the revised flyer after fix attempt ' + redesignAttempts + '...' : (multiRequestItems ? 'Running checks and confirming every requested change...' : 'Running overflow, visibility, readability, overlap, contrast, content and credit checks...'));
		setAiBusy(true, 'Step 4/6: ' + (redesignAttempts ? 'Re-checking after fix attempt ' + redesignAttempts + '...' : 'Verifying the flyer...'));
		scheduleStep(function () {
			verification = runAgentVerification(currentSpec, formatById(DB.format));
			if (activeScopePlan && scopeBaselineSpec) {
				var scopedVerifyIssues = scopedEditVerificationIssues(activeScopePlan, scopeBaselineSpec, currentSpec || DB.flyer, (currentResult && currentResult.patchMeta && currentResult.patchMeta.targetIds) || []);
				if (scopedVerifyIssues.length) {
					verification.issues = verification.issues.concat(scopedVerifyIssues);
					verification.ok = false;
				}
			}
			var pendingIssues = pendingRequestItemIssues(plan);
			if (pendingIssues.length) {
				verification.issues = verification.issues.concat(pendingIssues);
				verification.ok = false;
			}
			var redesignStep = agentPlanStepById(plan, 'redesign');
			if (verification.issues.length) {
				var issueSummary = verification.issues.length + ' issue' + (verification.issues.length === 1 ? '' : 's') + ' found: ' + truncate(verification.issues[0], 68);
				if (redesignAttempts < AGENT_MAX_FIX_ATTEMPTS) {
					markStep('verify', 'warning', issueSummary + (redesignAttempts ? ' after fix attempt ' + redesignAttempts : ''));
					runRedesignStep();
				} else {
					markStep('verify', 'warning', issueSummary + ' after ' + AGENT_MAX_FIX_ATTEMPTS + ' fix attempts');
					if (redesignStep) markStep('redesign', 'warning', 'Stopped after ' + AGENT_MAX_FIX_ATTEMPTS + ' fix attempts - ' + verification.issues.length + ' issue' + (verification.issues.length === 1 ? '' : 's') + ' still need review.');
					scheduleStep(runFinalizeStep);
				}
				return;
			}
			var verifiedDetail = 'Verified' + (redesignAttempts ? ' after fix attempt ' + redesignAttempts : '') + ': ' + verification.passed + '/' + verification.total + ' checks pass' + (verification.warnings.length ? ' - ' + verification.warnings.length + ' note' + (verification.warnings.length === 1 ? '' : 's') : '') + '.';
			if (multiRequestItems) verifiedDetail += ' All ' + multiRequestItems.length + ' requested changes verified.';
			markStep('verify', 'done', verifiedDetail);
			if (redesignStep) {
				if (redesignAttempts > 0) markStep('redesign', 'done', 'Fix attempt ' + redesignAttempts + '/' + AGENT_MAX_FIX_ATTEMPTS + ' resolved all verification issues.');
				else if (redesignStep.status === 'pending') markStep('redesign', 'skipped', 'No blocking verification issues - redesign pass not needed.');
			}
			scheduleStep(runFinalizeStep);
		});
	}
	function runRedesignStep() {
		redesignAttempts += 1;
		var fixSkill = agentSkillById('fix_issues');
		markStep('redesign', 'running', 'Fix attempt ' + redesignAttempts + '/' + AGENT_MAX_FIX_ATTEMPTS + ' - fixing ' + verification.issues.length + ' verified issue' + (verification.issues.length === 1 ? '' : 's') + '...');
		setAiBusy(true, 'Step 5/6: Fixing verified issues (attempt ' + redesignAttempts + '/' + AGENT_MAX_FIX_ATTEMPTS + ')...');
		var fixAgent = {
			plan: plan, activeSkill: fixSkill, verification: verification,
			fixAttempt: redesignAttempts, maxFixAttempts: AGENT_MAX_FIX_ATTEMPTS,
			pendingRequestItems: pendingRequestItemsForPrompt()
		};
		if (fixPatchFeedback) fixAgent.patchFeedback = fixPatchFeedback;
		var fixPrompt = buildAiPrompt(rawText, {
			agent: fixAgent,
			imageSearch: imageSearchContext,
			scopedEditPlan: activeScopePlan
		});
		callFlyerAi(fixPrompt, function (err, responseText) {
			if (!runStillActive()) return;
			if (err && !responseText) {
				markStep('redesign', 'warning', 'Fix attempt ' + redesignAttempts + ' could not run: ' + truncate(err, 70));
				scheduleStep(runFinalizeStep);
				return;
			}
			var fixed = interpretAiResponse(responseText, DB.format, { imageCandidates: imageSearchContext ? imageSearchContext.candidates : null, scopedEditPlan: activeScopePlan });
			if (fixed.action === 'patch-error') {
				var fixPatchErrorText = fixed.error || fixed.reply || 'The patch could not be applied.';
				if (redesignAttempts < AGENT_MAX_FIX_ATTEMPTS) {
					fixPatchFeedback = 'Patch validation error: ' + truncate(fixPatchErrorText, 160);
					markStep('redesign', 'running', 'Fix attempt ' + redesignAttempts + '/' + AGENT_MAX_FIX_ATTEMPTS + ' patch validation failed - retrying...');
					setAiBusy(true, 'Step 5/6: Retrying fix attempt ' + (redesignAttempts + 1) + '/' + AGENT_MAX_FIX_ATTEMPTS + '...');
					scheduleStep(runRedesignStep);
					return;
				}
				markStep('redesign', 'warning', 'Fix attempt ' + redesignAttempts + ' could not be applied: patch validation failed - kept the previous design.');
				scheduleStep(runFinalizeStep);
				return;
			}
			if (fixed.action !== 'build' || !fixed.spec) {
				markStep('redesign', 'warning', 'Fix attempt ' + redesignAttempts + ' was not a valid flyer - kept the previous design.');
				scheduleStep(runFinalizeStep);
				return;
			}
			fixPatchFeedback = '';
			materializeAgentResultImages(fixed, function (materializeError, preparedFixed) {
				if (!runStillActive()) return;
				var usableFixed = preparedFixed || fixed;
				if (!usableFixed || usableFixed.action !== 'build' || !usableFixed.spec) {
					markStep('redesign', 'warning', 'Fix attempt ' + redesignAttempts + ' was not a valid flyer - kept the previous design.');
					scheduleStep(runFinalizeStep);
					return;
				}
				var baselineBeforeFix = DB.flyer ? JSON.parse(JSON.stringify(DB.flyer)) : null;
				try {
					applyFlyerBuild(usableFixed.spec, usableFixed.summary || 'Redesigned after verification', usableFixed.suggestions, usableFixed.remember, {
						deferSessionSave: true, deferPersist: true,
						selectedImageCandidates: usableFixed.selectedImageCandidates || [],
						designPreservation: usableFixed.patchApplied ? null : { previousSpec: baselineBeforeFix, userText: rawText, editPlan: usableFixed.editPlan || [], mode: 'verification-fix' }
					});
					currentSpec = DB.flyer;
					if (multiRequestItems) markRequestItemsVerifiedAfterFix(plan, baselineBeforeFix, DB.flyer, usableFixed);
					var resolvedCount = multiRequestItems ? multiRequestItems.filter(function (item) { return item.status === 'done'; }).length : 0;
					markStep('redesign', 'done', 'Fix attempt ' + redesignAttempts + '/' + AGENT_MAX_FIX_ATTEMPTS + ' applied' + (multiRequestItems ? ' (' + resolvedCount + '/' + multiRequestItems.length + ' requested changes verified)' : '') + '; re-checking the flyer...');
				} catch (e) {
					markStep('redesign', 'warning', 'Fix attempt ' + redesignAttempts + ' could not be applied: ' + truncate(e && e.message ? e.message : 'unknown error', 70));
					scheduleStep(runFinalizeStep);
					return;
				}
				scheduleStep(function () { runVerifyStep(); });
			});
		});
	}
	function runFinalizeStep() {
		markStep('finalize', 'running', 'Running final verification and saving...');
		setAiBusy(true, 'Step 6/6: Finalizing and saving...');
		scheduleStep(function () {
			var finalVerification = runAgentVerification(currentSpec || DB.flyer, formatById(DB.format));
			if (activeScopePlan && scopeBaselineSpec) {
				var finalScopeIssues = scopedEditVerificationIssues(activeScopePlan, scopeBaselineSpec, currentSpec || DB.flyer, (currentResult && currentResult.patchMeta && currentResult.patchMeta.targetIds) || []);
				if (finalScopeIssues.length) {
					finalVerification.issues = finalVerification.issues.concat(finalScopeIssues);
					finalVerification.ok = false;
				}
			}
			var pendingFinalIssues = pendingRequestItemIssues(plan);
			if (pendingFinalIssues.length) {
				finalVerification.issues = finalVerification.issues.concat(pendingFinalIssues);
				finalVerification.ok = false;
			}
			if (finalVerification.issues.length) {
				markStep('finalize', 'warning', 'Saved with ' + finalVerification.issues.length + ' issue' + (finalVerification.issues.length === 1 ? '' : 's') + ' for review after ' + redesignAttempts + ' fix attempt' + (redesignAttempts === 1 ? '' : 's') + ': ' + truncate(finalVerification.issues[0], 60));
				finishAgent('completed', 'Review note: ' + truncate(finalVerification.issues[0], 110));
			} else {
				var finalDetail = 'Complete' + (redesignAttempts ? ' after ' + redesignAttempts + ' fix attempt' + (redesignAttempts === 1 ? '' : 's') : '') + ' - ' + finalVerification.passed + '/' + finalVerification.total + ' checks pass.';
				if (multiRequestItems) finalDetail += ' All ' + multiRequestItems.length + ' requested changes verified.';
				markStep('finalize', 'done', finalDetail);
				finishAgent('completed', '');
			}
		});
	}

	plan.status = 'running';
	plan.startedAt = nowIso();
	plan.note = '';
	renderChat();
	markStep('analyze', 'running', 'Reading the request, format rules and current flyer...');
	setAiBusy(true, 'Step 1/6: Analyzing the request...');
	scheduleStep(runAnalyzeStep);
}
function latestUserPromptEntry() {
	for (var i = CHAT.messages.length - 1; i >= 0; i--) {
		var message = CHAT.messages[i];
		if (!message || message.role !== 'user') continue;
		var displayText = cleanText(message.text, 4000);
		var metaPromptText = (message.meta && message.meta.promptText) ? String(message.meta.promptText) : '';
		if (!displayText && !metaPromptText) continue;
		return {
			text: String(metaPromptText || message.text || '').trim(),
			displayText: displayText || String(metaPromptText || '').trim()
		};
	}
	return null;
}
function rerunLatestPrompt() {
	if (leftPanelWorkInProgress()) { notify('The design agent is still working - wait a moment.', 'info'); return; }
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var latest = latestUserPromptEntry();
	if (!latest || !latest.text) { notify('There is no earlier prompt to re-run.', 'info'); return; }
	startAgentChatRequest(latest.text, latest.displayText, true);
}
function sendChatMessage(rawText, displayText) {
	startAgentChatRequest(rawText, displayText, false);
}
function requestScopedEditPlan(rawText, displayText, explicitScope) {
	var scopePrompt = buildScopedEditPlanPrompt(rawText, explicitScope);
	callFlyerAi(scopePrompt, function (err, responseText) {
		var scopePlan = parseScopedEditPlanResponse(err && !responseText ? '' : responseText, explicitScope, rawText, displayText, DB.flyer);
		if (err && !responseText) {
			scopePlan.analysisFallback = true;
			scopePlan.summary = 'AI scope analysis was unavailable; scope prepared from the current target blocks.';
		}
		appendScopeReviewMessage(scopePlan);
		setAiBusy(false);
		renderChat();
		saveCurrentSession();
		persist();
		lockUI(_readOnly);
	});
}
function confirmScopeEdit(scopeId) {
	if (_aiBusy || _agentRunActive) { notify('The design agent is still working - wait a moment.', 'info'); return; }
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var scopePlan = findScopeReviewPlan(scopeId);
	if (!scopePlan || scopePlan.status !== 'pending') return;
	if (!scopedEditScopeStillValid(scopePlan)) {
		scopePlan.status = 'expired';
		renderChat();
		saveCurrentSession();
		persist();
		notify('The flyer changed after this scope review - send the request again.', 'warning');
		return;
	}
	scopePlan.status = 'confirmed';
	scopePlan.confirmedAt = nowIso();
	renderChat();
	persist(true);
	startAgentChatRequest(scopePlan.rawText, scopePlan.displayText, true, { scopedEditPlan: scopePlan });
}
function cancelScopeEdit(scopeId) {
	var scopePlan = findScopeReviewPlan(scopeId);
	if (!scopePlan || scopePlan.status !== 'pending') return;
	scopePlan.status = 'cancelled';
	scopePlan.cancelledAt = nowIso();
	appendAiMessage({ text: 'Scope cancelled - no changes were applied.', kind: 'chat', suggestions: [] });
	renderChat();
	saveCurrentSession();
	persist();
}
function startAgentChatRequest(rawText, displayText, skipUserBubble, runOptions) {
	var text = cleanText(rawText, 4000);
	if (!text) return;
	if (_aiBusy || _agentRunActive) { notify('The design agent is still working - wait a moment.', 'info'); return; }
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var scopedEditPlan = runOptions && runOptions.scopedEditPlan ? runOptions.scopedEditPlan : null;
	if (!skipUserBubble) appendUserMessage(displayText ? cleanText(displayText, 500) : text, text);
	if (!scopedEditPlan && isScopedTargetEditRequest(text)) {
		var explicitScope = buildExplicitEditScope(text, DB.flyer);
		if (explicitScope) {
			setAiBusy(true, 'Reading target blocks and preparing the scope review...');
			persist(true);
			ensureChatSession(function () {
				saveCurrentSession();
				autoTitleSession();
				requestScopedEditPlan(text, displayText, explicitScope);
			});
			return;
		}
	}
	var plan = createAgentPlan(text, displayText, scopedEditPlan);
	appendAgentPlanMessage(plan);
	setAiBusy(true, 'Preparing the agent task list...');
	persist(true);
	ensureChatSession(function () {
		saveCurrentSession();
		autoTitleSession();
		beginAgentRun(plan, text, displayText, scopedEditPlan ? { scopedEditPlan: scopedEditPlan } : null);
	});
}
function appendUserMessage(text, rawPromptText) {
	var user = _user || getUserSafe() || {};
	var message = { role: 'user', text: text, time: nowIso(), userId: String(user.id || 'anon'), userName: String(user.name || 'User') };
	if (rawPromptText && (String(rawPromptText) !== String(text) || String(rawPromptText).length > 2000)) message.meta = { promptText: truncate(String(rawPromptText), 4000) };
	CHAT.messages.push(message);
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
		applyFlyerBuild(result.spec, result.summary, result.suggestions, result.remember, { designPreservation: result.patchApplied ? null : { userText: _latestPromptUserText || '', editPlan: result.editPlan || [] } });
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
function applyFlyerBuild(spec, summary, suggestions, remember, options) {
	var wasFirstPageBuild = !DB.flyer;
	var preservationContext = options && options.designPreservation ? options.designPreservation : null;
	var previousFlyerSnapshot = preservationContext && preservationContext.previousSpec ? preservationContext.previousSpec : (DB.flyer ? JSON.parse(JSON.stringify(DB.flyer)) : null);
	var selectedFreeIdsBeforeApply = [];
	try { selectedFreeIdsBeforeApply = selectedFreeElementIds(); } catch (e) {}
	var preservationStats = null;
	var previousHiddenTargetIds = hiddenTargetIdList(DB.flyer);
	var previousHiddenFreeElementIds = hiddenFreeElementIdList(DB.flyer);
	if (DB.paletteChoice) { spec.palette = DB.paletteChoice; spec.accent = ''; }
	else if (!DB.flyer && !DB.referenceTemplate && DARK_PALETTE_IDS[spec.palette]) {
		var subjectPaletteText = String(_latestPromptUserText || '');
		if (!subjectRequestsDarkPalette(subjectPaletteText)) {
			var subjectPalette = suggestPaletteForUserText(subjectPaletteText);
			if (subjectPalette && !DARK_PALETTE_IDS[subjectPalette]) spec.palette = subjectPalette;
		}
	}
	if (preservationContext && previousFlyerSnapshot && previousFlyerSnapshot.freeDesign && spec.freeDesign) {
		try {
			preservationStats = preserveExistingDesignOnEdit(previousFlyerSnapshot, spec, {
				userText: preservationContext.userText || '',
				editPlan: preservationContext.editPlan || [],
				selectedIds: preservationContext.selectedIds || selectedFreeIdsBeforeApply,
				mode: preservationContext.mode || 'edit'
			});
		} catch (preservationError) { preservationStats = null; }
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
	_multiSelectionFreeIds = [];
	_captionEditing = false;
	renderAttachCard();
	resetChatPlaceholder();
	var previousFreeOverrides = (DB.flyer && DB.flyer.freeOverrides) ? DB.flyer.freeOverrides : {};
	var mergedFreeOverrides = mergeFreeOverridesForSpec(previousFreeOverrides, spec.freeOverrides || {}, spec);
	if (Object.keys(mergedFreeOverrides).length) spec.freeOverrides = mergedFreeOverrides;
	else delete spec.freeOverrides;
	var mergedHiddenTargetIds = mergeHiddenTargetIdsForSpec(previousHiddenTargetIds, spec.hiddenTargetIds, spec);
	if (mergedHiddenTargetIds.length) spec.hiddenTargetIds = mergedHiddenTargetIds;
	else delete spec.hiddenTargetIds;
	var mergedHiddenFreeElementIds = mergeHiddenFreeElementIdsForSpec(previousHiddenFreeElementIds, spec.hiddenFreeElementIds, spec);
	if (mergedHiddenFreeElementIds.length) spec.hiddenFreeElementIds = mergedHiddenFreeElementIds;
	else delete spec.hiddenFreeElementIds;
	delete spec.staticLayout;
	DB.flyer = spec;
	DB.flyerFormat = DB.format;
	if (options && options.selectedImageCandidates) rememberUsedImageCandidates(options.selectedImageCandidates);
	rememberFlyerInSharedScope(spec, remember);
	var suggestList = (suggestions && suggestions.length) ? suggestions.slice() : (spec.suggestions || []).slice();
	if (!suggestList.length) suggestList = ['Make the headline bigger', 'Make the layout more dynamic', 'Add a photo to the flyer'];
	if (_companyProfile && _companyProfile.logos && _companyProfile.logos.length && !freeDesignLogoImages(spec).length) {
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
		meta: { palette: spec.palette }
	});
	renderAll();
	if (wasFirstPageBuild) autoSeparateOverlappingTextElements();
	recordAutoVersionIfChanged();
	if (!(options && options.deferSessionSave)) saveCurrentSession();
	if (!(options && options.deferPersist)) persist();
	if (window.matchMedia && window.matchMedia('(max-width: 1040px)').matches) {
		var wrap = el('fl-stage-wrap');
		if (wrap && wrap.scrollIntoView) { try { wrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }
	}
	return preservationStats;
}
function recordAutoVersionIfChanged() {
	if (!DB || !Array.isArray(DB.pages)) return null;
	if (!DB.pages.some(function (page) { return !!(page && page.flyer); })) return null;
	var snapshotKey = JSON.stringify(DB.pages);
	if (_lastAutoVersionPagesJson === snapshotKey) return null;
	var existing = Array.isArray(DB.savedVersions) ? DB.savedVersions : [];
	if (existing.length && JSON.stringify(existing[0].pages || []) === snapshotKey) { _lastAutoVersionPagesJson = snapshotKey; return null; }
	var filtered = existing.filter(function (entry) { return entry && JSON.stringify(entry.pages || []) !== snapshotKey; });
	var snapshotPages = JSON.parse(snapshotKey);
	var entry = {
		id: uid('ver'),
		name: autoVersionLabelForPages(snapshotPages, DB.activePageId),
		at: nowIso(),
		by: currentUserSnapshot(),
		source: 'auto',
		activePageId: DB.activePageId,
		pages: snapshotPages
	};
	filtered.unshift(entry);
	DB.savedVersions = pruneVersionEntries(filtered);
	_lastAutoVersionPagesJson = snapshotKey;
	renderDesignCounts();
	return entry;
}
function documentVersionKeyFromDb() {
	try { return JSON.stringify(DB && Array.isArray(DB.pages) ? DB.pages : []); } catch (e) { return ''; }
}
function resetChatPlaceholder() {
	var input = el('fl-chat-input');
	if (!input) return;
	var pages = Array.isArray(DB.pages) ? DB.pages : [];
	if (pages.length > 1) {
		var page = activePage();
		input.placeholder = 'Describe or edit page "' + truncate(page.name, 24) + '": what, when, where, price, contact...';
	} else {
		input.placeholder = CHAT_PLACEHOLDER;
	}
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
	{ id: 'fl-palette-picker', triggerId: 'fl-palette-trigger', menuId: 'fl-palette-menu' },
	{ id: 'fl-export-picker', triggerId: 'fl-export-trigger', menuId: 'fl-export-menu' },
	{ id: 'fl-actions-picker', triggerId: 'fl-actions-trigger', menuId: 'fl-actions-menu' }
];
function designMenuById(pickerId) {
	for (var i = 0; i < DESIGN_MENUS.length; i++) if (DESIGN_MENUS[i].id === pickerId) return DESIGN_MENUS[i];
	return null;
}
function positionActionsMenuWithinViewport() {
	var menu = el('fl-actions-menu');
	var trigger = el('fl-actions-trigger');
	if (!menu || !trigger) return;
	var triggerRect = trigger.getBoundingClientRect();
	var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 1024;
	var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 768;
	var menuWidth = Math.min(286, Math.max(200, viewportWidth - 20));
	menu.style.position = 'fixed';
	menu.style.right = 'auto';
	menu.style.width = menuWidth + 'px';
	menu.style.left = '0px';
	menu.style.top = '0px';
	var menuHeight = menu.offsetHeight || 202;
	var left = triggerRect.right - menuWidth;
	if (left < 10) left = 10;
	if (left + menuWidth > viewportWidth - 10) left = Math.max(10, viewportWidth - 10 - menuWidth);
	var top = triggerRect.bottom + 5;
	if (top + menuHeight > viewportHeight - 10) top = triggerRect.top - menuHeight - 5;
	if (top < 10) top = 10;
	if (top + menuHeight > viewportHeight - 10) top = Math.max(10, viewportHeight - 10 - menuHeight);
	menu.style.left = Math.round(left) + 'px';
	menu.style.top = Math.round(top) + 'px';
}
function positionPaletteMenuWithinViewport() {
	var menu = el('fl-palette-menu');
	var trigger = el('fl-palette-trigger');
	var picker = el('fl-palette-picker');
	if (!menu || !trigger || !picker) return;
	var triggerRect = trigger.getBoundingClientRect();
	var pickerRect = picker.getBoundingClientRect();
	var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 1024;
	var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 768;
	var menuWidth = Math.min(236, Math.max(200, viewportWidth - 20));
	var viewportLeft = triggerRect.right - menuWidth;
	if (viewportLeft < 10) viewportLeft = 10;
	if (viewportLeft + menuWidth > viewportWidth - 10) viewportLeft = Math.max(10, viewportWidth - 10 - menuWidth);
	menu.style.width = menuWidth + 'px';
	menu.style.right = 'auto';
	menu.style.left = Math.round(viewportLeft - pickerRect.left) + 'px';
	menu.style.top = '';
	menu.style.bottom = '';
	menu.style.maxHeight = '';
	var menuHeight = menu.offsetHeight || 320;
	var spaceBelow = viewportHeight - triggerRect.bottom - 15;
	var spaceAbove = triggerRect.top - 15;
	if (spaceBelow < Math.min(menuHeight, 160) && spaceAbove > spaceBelow) {
		menu.style.top = 'auto';
		menu.style.bottom = 'calc(100% + 5px)';
		menu.style.maxHeight = Math.max(120, Math.min(360, spaceAbove - 5)) + 'px';
	} else {
		menu.style.maxHeight = Math.max(120, Math.min(360, spaceBelow - 5)) + 'px';
	}
}
function setDesignMenuOpen(config, open) {
	if (!config) return;
	var picker = el(config.id), trigger = el(config.triggerId), menu = el(config.menuId);
	if (!picker || !trigger || !menu) return;
	menu.hidden = !open;
	menu.style.display = open ? (config.id === 'fl-palette-picker' ? 'grid' : 'flex') : 'none';
	picker.classList.toggle('is-open', !!open);
	trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
	if (open && config.id === 'fl-actions-picker') positionActionsMenuWithinViewport();
	if (open && config.id === 'fl-palette-picker') positionPaletteMenuWithinViewport();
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
	var options = qsa('button[role="option"], button[role="menuitem"]', menu);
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
	var options = qsa('button[role="option"], button[role="menuitem"]', menu);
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
function designDirectionById(id) {
	for (var i = 0; i < DESIGN_DIRECTIONS.length; i++) if (DESIGN_DIRECTIONS[i].id === id) return DESIGN_DIRECTIONS[i];
	return null;
}
function setActivePageDesignDirection(directionId) {
	if (!canEditNow()) { notify('Read-only mode - the direction cannot be changed.', 'warning'); return; }
	var valid = designDirectionById(directionId);
	activePage().designDirection = valid ? valid.id : '';
	renderAll();
	persist();
	notify(valid ? 'Creative direction: ' + valid.label + '. The AI follows it on the next design edit.' : 'Creative direction: Auto - the AI chooses a varied composition.', 'info');
}
function renderDesignControls() {
	var app = el('fl-app');
	if (app) app.classList.add('fl-free-mode');
	var directionSelect = el('fl-design-direction');
	if (directionSelect) {
		var currentDirection = activePage().designDirection || '';
		var directionHtml = '<option value="">Auto - varied by AI</option>';
		DESIGN_DIRECTIONS.forEach(function (direction) {
			directionHtml += '<option value="' + escAttr(direction.id) + '">' + esc(direction.label) + '</option>';
		});
		directionSelect.innerHTML = directionHtml;
		directionSelect.value = currentDirection;
		directionSelect.disabled = !canEditNow() || _aiBusy || _agentRunActive;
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
function pageFormatLabel(page) {
	return formatById(page && page.format ? page.format : defaultFormatId()).name;
}
function nextAutoPageName() {
	var number = (DB.pages ? DB.pages.length : 0) + 1;
	var names = {};
	(DB.pages || []).forEach(function (page) { names[String(page.name || '').toLowerCase()] = true; });
	while (names[('page ' + number).toLowerCase()]) number++;
	return 'Page ' + number;
}
function clearPageInteractionState() {
	if (_inlineTextEdit) cancelInlineTextEdit();
	_pendingImage = null;
	_elementSelection = null;
	_multiSelectionFreeIds = [];
	_captionEditing = false;
	_previewZoomMode = 'fit';
	_previewZoomScale = 1;
	resetDesignUndoHistory();
	resetChatPlaceholder();
}
function switchActivePage(pageId) {
	if (!DB || !Array.isArray(DB.pages)) return false;
	var targetId = String(pageId || '');
	if (!DB.pages.some(function (page) { return page.id === targetId; })) return false;
	if (DB.activePageId === targetId) return false;
	if (_aiBusy || _agentRunActive) { notify('Wait for the AI to finish before changing pages.', 'info'); return false; }
	if (_inlineTextEdit) finishInlineTextEdit();
	cacheActivePageChatMessages();
	saveCurrentSession();
	DB.activePageId = targetId;
	DB.activeAlternativeId = '';
	applyActivePageChatState(targetId);
	clearPageInteractionState();
	renderAll();
	persist(false, true);
	notify('Page: ' + truncate(activePage().name, 40), 'info');
	return true;
}
function addDocumentPage() {
	if (!canEditNow()) { notify('Read-only mode - pages cannot be added.', 'warning'); return null; }
	if (_aiBusy || _agentRunActive) { notify('Wait for the AI to finish before adding a page.', 'info'); return null; }
	if (!Array.isArray(DB.pages)) DB.pages = [defaultPageRecord()];
	if (DB.pages.length >= PAGE_MAX) { notify('A document can hold up to ' + PAGE_MAX + ' pages.', 'warning'); return null; }
	var current = activePage();
	cacheActivePageChatMessages();
	saveCurrentSession();
	var newPage = defaultPageRecord(current ? current.format : defaultFormatId(), nextAutoPageName(), current ? current.paletteChoice : '');
	newPage.designDirection = current && current.designDirection ? current.designDirection : '';
	DB.pages.push(newPage);
	DB.activePageId = newPage.id;
	DB.activeAlternativeId = '';
	applyActivePageChatState(newPage.id);
	clearPageInteractionState();
	renderAll();
	persist();
	notify('Added ' + newPage.name + ' (' + pageFormatLabel(newPage) + ').', 'success');
	return newPage;
}
function duplicateActivePage() {
	if (!canEditNow()) { notify('Read-only mode - pages cannot be duplicated.', 'warning'); return null; }
	if (_aiBusy || _agentRunActive) { notify('Wait for the AI to finish before duplicating a page.', 'info'); return null; }
	if (!Array.isArray(DB.pages) || !DB.pages.length) return null;
	if (DB.pages.length >= PAGE_MAX) { notify('A document can hold up to ' + PAGE_MAX + ' pages.', 'warning'); return null; }
	var currentIndex = activePageIndex();
	var current = DB.pages[currentIndex];
	cacheActivePageChatMessages();
	saveCurrentSession();
	var copy = cloneSharedValue(current);
	copy.id = uid('pg');
	copy.name = truncate('Copy of ' + (current.name || ('Page ' + (currentIndex + 1))), 60);
	if ((DB.pages || []).some(function (page) { return page.id === copy.id; })) copy.id = uid('pg');
	DB.pages.splice(currentIndex + 1, 0, copy);
	DB.activePageId = copy.id;
	DB.activeAlternativeId = '';
	applyActivePageChatState(copy.id);
	clearPageInteractionState();
	renderAll();
	persist();
	notify('Duplicated page: ' + truncate(copy.name, 40), 'success');
	return copy;
}
function renameActivePageTo(name) {
	if (!canEditNow()) { notify('Read-only mode - pages cannot be renamed.', 'warning'); return false; }
	var nextName = cleanText(name, 60);
	if (!nextName) { notify('Type a page name first.', 'info'); return false; }
	activePage().name = nextName;
	renderAll();
	persist();
	notify('Page renamed: ' + truncate(nextName, 40), 'info');
	return true;
}
function openPageRenameModal() {
	if (!canEditNow()) { notify('Read-only mode - pages cannot be renamed.', 'warning'); return; }
	var current = activePage();
	_modalClickHandler = function (target) {
		var act = target.getAttribute('data-modal-act');
		if (act === 'close') { closeModal(); return; }
		if (act === 'page-rename-save') {
			var input = el('fl-page-name-input');
			if (renameActivePageTo(input ? input.value : '')) closeModal();
		}
	};
	openModal(
		'<div class="fl-modal-head"><div class="fl-modal-title">Rename page</div>' +
		'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="close" aria-label="Close">✕</button></div>' +
		'<label class="fl-design-label" for="fl-page-name-input">Page name</label>' +
		'<input class="fl-design-input" id="fl-page-name-input" type="text" maxlength="60" value="' + escAttr(current.name) + '" aria-label="Page name">' +
		'<div class="fl-modal-actions"><button type="button" class="fl-btn fl-btn-ghost" data-modal-act="close">Cancel</button>' +
		'<button type="button" class="fl-btn fl-btn-primary" data-modal-act="page-rename-save">Save name</button></div>'
	);
	var input = el('fl-page-name-input');
	if (input) { try { input.focus(); input.select(); } catch (e) {} }
}
function deleteActivePage() {
	if (!canEditNow()) { notify('Read-only mode - pages cannot be deleted.', 'warning'); return false; }
	if (_aiBusy || _agentRunActive) { notify('Wait for the AI to finish before deleting a page.', 'info'); return false; }
	if (!Array.isArray(DB.pages) || DB.pages.length <= 1) { notify('Keep at least one page in a document.', 'info'); return false; }
	var currentIndex = activePageIndex();
	var current = DB.pages[currentIndex];
	confirmDialog('Delete page?', 'Delete "' + current.name + '"? Its flyer, target format and page chat will be removed. This cannot be undone.', 'Delete page', function () {
		cacheActivePageChatMessages();
		saveCurrentSession();
		DB.pages.splice(currentIndex, 1);
		if (DB.pageChatSessionIds) delete DB.pageChatSessionIds[current.id];
		delete _pageChatMessageCache[current.id];
		var nextIndex = Math.min(currentIndex, DB.pages.length - 1);
		DB.activePageId = DB.pages[nextIndex].id;
		DB.activeAlternativeId = '';
		applyActivePageChatState(DB.activePageId);
		clearPageInteractionState();
		renderAll();
		persist();
		notify('Deleted page.', 'info');
	});
	return true;
}
function handlePagesBarClick(event) {
	var target = event.target;
	if (!target || !target.closest) return;
	var pageTab = target.closest('[data-page-id]');
	if (pageTab) { event.preventDefault(); switchActivePage(pageTab.getAttribute('data-page-id')); return; }
	var button = target.closest('button');
	if (!button) return;
	var id = button.id || '';
	if (id === 'btn-page-add') { event.preventDefault(); addDocumentPage(); }
	else if (id === 'btn-page-duplicate') { event.preventDefault(); duplicateActivePage(); }
	else if (id === 'btn-page-rename') { event.preventDefault(); openPageRenameModal(); }
	else if (id === 'btn-page-delete') { event.preventDefault(); deleteActivePage(); }
}
function renderPagesBar() {
	var host = el('fl-pages-bar');
	if (!host) return;
	var pages = Array.isArray(DB.pages) ? DB.pages : [];
	var editable = canEditNow() && !_aiBusy && !_agentRunActive;
	var addIcon = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"></path></svg>';
	var duplicateIcon = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="8" y="8" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg>';
	var renameIcon = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 20h4l10-10-4-4L4 16v4Z"></path><path d="m13 6 4 4"></path></svg>';
	var deleteIcon = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h10l1-13"></path><path d="M10 11v5M14 11v5"></path></svg>';
	var html = '<span class="fl-page-tabs" id="fl-page-tabs" role="presentation">';
	pages.forEach(function (page, index) {
		var active = page.id === DB.activePageId;
		var formatName = pageFormatLabel(page);
		var pageDescription = 'Page ' + (index + 1) + ' of ' + pages.length + ': ' + page.name + ' - ' + formatName + (page.flyer ? '' : ' (empty)');
		html += '<button type="button" class="fl-page-tab' + (active ? ' active' : '') + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" aria-label="' + escAttr(pageDescription) + '" data-page-id="' + escAttr(page.id) + '" title="' + escAttr(pageDescription) + '"><span class="fl-page-number">' + (index + 1) + '</span></button>';
	});
	html += '</span><span class="fl-page-actions">' +
		'<button type="button" class="fl-icon-btn fl-page-icon-btn" id="btn-page-add"' + (editable && pages.length < PAGE_MAX ? '' : ' disabled') + ' title="' + escAttr('Add a blank page using the active page format') + '" aria-label="Add page">' + addIcon + '</button>' +
		'<button type="button" class="fl-icon-btn fl-page-icon-btn" id="btn-page-duplicate"' + (editable && pages.length < PAGE_MAX ? '' : ' disabled') + ' title="' + escAttr('Duplicate the active page') + '" aria-label="Duplicate page">' + duplicateIcon + '</button>' +
		'<button type="button" class="fl-icon-btn fl-page-icon-btn" id="btn-page-rename"' + (editable ? '' : ' disabled') + ' title="' + escAttr('Rename the active page') + '" aria-label="Rename page">' + renameIcon + '</button>' +
		'<button type="button" class="fl-icon-btn fl-page-icon-btn" id="btn-page-delete"' + (editable && pages.length > 1 ? '' : ' disabled') + ' title="' + escAttr('Delete the active page') + '" aria-label="Delete page">' + deleteIcon + '</button>' +
		'</span>';
	host.innerHTML = html;
	var tabsHost = host.querySelector('.fl-page-tabs');
	var activeTab = host.querySelector('.fl-page-tab.active');
	if (tabsHost && activeTab) {
		var tabsRect = tabsHost.getBoundingClientRect();
		var activeRect = activeTab.getBoundingClientRect();
		if (activeRect.right > tabsRect.right - 4) tabsHost.scrollLeft += activeRect.right - tabsRect.right + 8;
		else if (activeRect.left < tabsRect.left + 4) tabsHost.scrollLeft -= tabsRect.left - activeRect.left + 8;
	}
}
function renderAll() {
	renderFormatBar();
	renderPagesBar();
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
	updateUndoRedoButtons();
	lockUI(_readOnly);
	try { tool.resize(); } catch (e) {}
}
function renderPreview() {
	_fontPreviewRenderToken++;
	var previewFontToken = _fontPreviewRenderToken;
	var stage = el('fl-stage');
	var empty = el('fl-preview-empty');
	var meta = el('fl-preview-meta');
	var flag = el('fl-overflow-flag');
	var zoomControls = el('fl-zoom-controls');
	_overflowInfo = null;
	_visibleAreaInfo = null;
	_readabilityInfo = null;
	_textOverlapInfo = null;
	_overrideContrastInfo = {};
	if (!stage) return;
	var format = formatById(DB.format);
	if (!DB.flyer) {
		_previewZoomMode = 'fit';
		_previewZoomScale = 1;
		stage.innerHTML = '';
		if (empty) empty.style.display = 'flex';
		if (meta) meta.innerHTML = '<strong>' + format.w + ' × ' + format.h + ' px</strong>' + (format.kind === 'print' ? ' (' + format.pw + ' × ' + format.ph + ' mm)' : '');
		if (flag) flag.style.display = 'none';
		if (zoomControls) zoomControls.hidden = true;
		return;
	}
	if (empty) empty.style.display = 'none';
	if (zoomControls) zoomControls.hidden = false;
	var freeFitInfo = freeDesignFormatFit(DB.flyer, format, DB.flyerFormat);
	function previewStageHtml(ignoreStaticLayout) {
		var previewScopeToken = 'preview-' + (DB.activePageId || 'single');
		return '<div class="fl-scaler" id="fl-scaler"><div class="fl-scaled" id="fl-scaled">' + renderFlyerHtml(DB.flyer, format, { freeFit: freeFitInfo, ignoreStaticLayout: !!ignoreStaticLayout, cssScopeToken: previewScopeToken }) + '</div></div>';
	}
	stage.innerHTML = previewStageHtml(false);
	scalePreview();
	var fontRequests = collectFontRequestsForSpec(DB.flyer);
	var pendingFontRequests = pendingGoogleFontRequestsForSpec(DB.flyer);
	var needsStaticLayoutCapture = !freeFitInfo && !staticLayoutForSpec(DB.flyer, 'free', format) && !pendingFontRequests.length;
	if (needsStaticLayoutCapture) {
		var capturedStaticLayout = captureStaticLayoutFromStage(DB.flyer, format);
		if (capturedStaticLayout) {
			DB.flyer.staticLayout = capturedStaticLayout;
			stage.innerHTML = previewStageHtml(false);
			scalePreview();
		}
	}
	measureFlyerOverflow();
	measureFlyerVisibleArea();
	measureFlyerReadability();
	measureFlyerTextOverlap();
	measureOverrideContrast();
	updateFlyerOverflowFlag();
	var notes = [];
	var activeDesignAlternative = activeAlternative();
	if ((DB.pages || []).length > 1) notes.push('<strong>Page ' + (activePageIndex() + 1) + ' of ' + DB.pages.length + '</strong> · ' + esc(activePage().name));
	if (activeDesignAlternative) notes.push('<strong>' + esc(activeDesignAlternative.name) + '</strong> · alternative');
	notes.push('<strong>Free HTML/CSS</strong>');
	notes.push('<strong>' + esc(paletteName(DB.flyer.palette)) + '</strong>');
	notes.push(esc(format.name) + ' ' + format.w + '×' + format.h + (format.kind === 'print' ? ' · ' + format.pw + '×' + format.ph + ' mm' : ''));
	if (DB.flyer.accent) notes.push(esc(DB.flyer.accent));
	if (DB.flyer.cta && DB.flyer.cta.url) notes.push('CTA linked');
	if (DB.flyerFormat && DB.flyerFormat !== DB.format) notes.push('made for ' + esc(formatById(DB.flyerFormat).name) + ' · Fit format');
	if (meta) meta.innerHTML = notes.join(' · ');
	if (fontRequests.length) {
		prepareFontsForSpec(DB.flyer, function () {
			if (previewFontToken !== _fontPreviewRenderToken) return;
			if (!freeFitInfo && !staticLayoutForSpec(DB.flyer, 'free', format)) {
				var lateCapturedStaticLayout = captureStaticLayoutFromStage(DB.flyer, format);
				if (lateCapturedStaticLayout) {
					DB.flyer.staticLayout = lateCapturedStaticLayout;
					stage.innerHTML = previewStageHtml(false);
					scalePreview();
				}
			}
			measureFlyerOverflow();
			measureFlyerVisibleArea();
			measureFlyerReadability();
			measureFlyerTextOverlap();
			measureOverrideContrast();
			updateFlyerOverflowFlag();
			renderChecks();
			renderPreviewSide();
		});
	}
}
var _previewZoomMode = 'fit';
var _previewZoomScale = 1;
var PREVIEW_ZOOM_MIN = 0.05;
var PREVIEW_ZOOM_MAX = 4;
var PREVIEW_ZOOM_STEP = 1.25;
function previewFitScaleForDimensions(format, availableWidth, availableHeight, viewportWidth) {
	var widthFit = availableWidth / format.w;
	if (viewportWidth > 0 && viewportWidth <= 640) {
		var phoneFit = Math.min(widthFit, 1.2);
		return isFinite(phoneFit) && phoneFit > 0 ? phoneFit : 0.3;
	}
	var fitScale = Math.min(widthFit, availableHeight / format.h, 1.2);
	if (!isFinite(fitScale) || fitScale <= 0) fitScale = 0.3;
	return fitScale;
}
function previewFitScaleForWrap(format, wrap) {
	var scrollbarWidth = Math.max(0, wrap.offsetWidth - wrap.clientWidth);
	var scrollbarHeight = Math.max(0, wrap.offsetHeight - wrap.clientHeight);
	var viewportWidth = 0;
	try { viewportWidth = window.innerWidth || 0; } catch (e) { viewportWidth = 0; }
	var paddingAllowance = viewportWidth > 0 && viewportWidth <= 640 ? 12 : 28;
	var availableWidth = Math.max(120, wrap.clientWidth + scrollbarWidth - paddingAllowance);
	var availableHeight = Math.max(120, wrap.clientHeight + scrollbarHeight - paddingAllowance);
	return previewFitScaleForDimensions(format, availableWidth, availableHeight, viewportWidth);
}
function updatePreviewZoomControls(scale) {
	var controls = el('fl-zoom-controls');
	var readout = el('fl-zoom-readout');
	var fitButton = el('btn-zoom-fit');
	var outButton = el('btn-zoom-out');
	var inButton = el('btn-zoom-in');
	if (controls) controls.hidden = !DB.flyer;
	if (readout) readout.textContent = Math.round(scale * 100) + '%';
	if (fitButton) {
		var atFit = _previewZoomMode !== 'custom';
		fitButton.classList.toggle('active', atFit);
		fitButton.setAttribute('aria-pressed', atFit ? 'true' : 'false');
	}
	if (outButton) outButton.disabled = scale <= PREVIEW_ZOOM_MIN + 0.0005;
	if (inButton) inButton.disabled = scale >= PREVIEW_ZOOM_MAX - 0.0005;
}
function previewCurrentScale() {
	var wrap = el('fl-stage-wrap');
	var format = formatById(DB.format);
	if (!wrap || !format) return 1;
	if (_previewZoomMode === 'custom') return _previewZoomScale;
	return previewFitScaleForWrap(format, wrap);
}
function zoomPreviewBy(factor) {
	if (!DB.flyer) return;
	var currentScale = previewCurrentScale();
	var nextScale = Math.max(PREVIEW_ZOOM_MIN, Math.min(PREVIEW_ZOOM_MAX, currentScale * factor));
	if (Math.abs(nextScale - currentScale) < 0.0005) return;
	_previewZoomMode = 'custom';
	_previewZoomScale = nextScale;
	scalePreview(true);
}
function resetPreviewZoomFit() {
	_previewZoomMode = 'fit';
	_previewZoomScale = 1;
	scalePreview(false);
}
function scalePreview(preserveViewportCenter) {
	var scaler = el('fl-scaler');
	var wrap = el('fl-stage-wrap');
	if (!scaler || !wrap) return;
	var format = formatById(DB.format);
	var anchor = null;
	if (preserveViewportCenter) {
		var beforeRect = scaler.getBoundingClientRect();
		var wrapBeforeRect = wrap.getBoundingClientRect();
		if (beforeRect.width > 0 && beforeRect.height > 0) {
			anchor = {
				x: (wrapBeforeRect.left + wrap.clientWidth / 2 - beforeRect.left) / beforeRect.width,
				y: (wrapBeforeRect.top + wrap.clientHeight / 2 - beforeRect.top) / beforeRect.height
			};
		}
	}
	var fitScale = previewFitScaleForWrap(format, wrap);
	var scale = _previewZoomMode === 'custom' ? _previewZoomScale : fitScale;
	if (!isFinite(scale) || scale <= 0) scale = fitScale || 0.3;
	scale = Math.max(PREVIEW_ZOOM_MIN, Math.min(PREVIEW_ZOOM_MAX, scale));
	scaler.style.width = Math.round(format.w * scale) + 'px';
	scaler.style.height = Math.round(format.h * scale) + 'px';
	var scaled = el('fl-scaled');
	if (scaled) scaled.style.transform = 'scale(' + scale + ')';
	if (preserveViewportCenter && anchor) {
		var afterRect = scaler.getBoundingClientRect();
		var wrapAfterRect = wrap.getBoundingClientRect();
		wrap.scrollLeft += afterRect.left + anchor.x * afterRect.width - (wrapAfterRect.left + wrap.clientWidth / 2);
		wrap.scrollTop += afterRect.top + anchor.y * afterRect.height - (wrapAfterRect.top + wrap.clientHeight / 2);
	} else if (_previewZoomMode !== 'custom') {
		wrap.scrollLeft = 0;
		wrap.scrollTop = 0;
	}
	updatePreviewZoomControls(scale);
	refreshStagePickBox();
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
function updateFlyerOverflowFlag() {
	var flag = el('fl-overflow-flag');
	if (!flag) return;
	var outside = _visibleAreaInfo && _visibleAreaInfo.count ? _visibleAreaInfo : null;
	var tooTall = _overflowInfo && _overflowInfo.overflow;
	if (outside) {
		flag.textContent = 'Content goes outside the visible frame';
		flag.title = outside.samples && outside.samples.length ? ('Outside: ' + outside.samples[0]) : 'Move the content inside the frame.';
		flag.style.display = 'block';
	} else if (tooTall) {
		flag.textContent = 'Content is taller than the frame';
		flag.title = '';
		flag.style.display = 'block';
	} else {
		flag.textContent = 'Content is taller than the frame';
		flag.title = '';
		flag.style.display = 'none';
	}
}
function visibleAreaElementIsHidden(element, stopAt) {
	var current = element;
	while (current && current.nodeType === 1) {
		var style = null;
		try { style = window.getComputedStyle(current); } catch (e) {}
		if (style) {
			if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return true;
			var opacity = parseFloat(style.opacity || '1');
			if (isFinite(opacity) && opacity <= 0.02) return true;
		}
		if (current === stopAt) break;
		current = current.parentElement;
	}
	return false;
}
function visibleAreaElementIsAriaHidden(element, stopAt) {
	var current = element;
	while (current && current.nodeType === 1) {
		if (String((current.getAttribute && current.getAttribute('aria-hidden')) || '').toLowerCase() === 'true') return true;
		if (current === stopAt) break;
		current = current.parentElement;
	}
	return false;
}
function visibleAreaElementHasDirectText(element) {
	var childNodes = element.childNodes || [];
	for (var i = 0; i < childNodes.length; i++) {
		if (childNodes[i].nodeType === 3 && String(childNodes[i].nodeValue || '').replace(/\s+/g, '')) return true;
	}
	return false;
}
function measureFlyerVisibleArea() {
	_visibleAreaInfo = { count: 0, checked: 0, samples: [], items: [] };
	var scaled = el('fl-scaled');
	if (!scaled || typeof document === 'undefined') return;
	var flyer = scaled.querySelector('.fl-flyer');
	if (!flyer) return;
	var freeRoot = flyer.querySelector('.fl-free-root');
	if (!freeRoot) return;
	var frameRect = freeRoot.getBoundingClientRect();
	if (!frameRect || !isFinite(frameRect.width) || frameRect.width <= 0 || frameRect.height <= 0) return;
	var unitScreenPx = frameRect.width / 100;
	var tolerance = Math.max(1.5, unitScreenPx * 0.6);
	function addIssue(element, reason, rect, bounds, sides) {
		var idNode = element.closest ? element.closest('[data-fl-element-id]') : null;
		var elementId = idNode ? freeElementIdOf(idNode) : '';
		var dedupeKey = elementId || (String(element.tagName || '') + ':' + Math.round(rect.left) + ':' + Math.round(rect.top));
		if (seenIssueKeys[dedupeKey]) return;
		seenIssueKeys[dedupeKey] = true;
		var tag = String(element.tagName || 'div').toLowerCase();
		var altText = element.getAttribute ? (element.getAttribute('alt') || element.getAttribute('aria-label') || '') : '';
		var ownLabel = tag === 'img' ? (altText || 'Photo') : (idNode && idNode.getAttribute('aria-label')) || altText || cleanText(element.textContent || '', 32);
		var worstOverflow = 0;
		var sideNames = [];
		sides.forEach(function (side) {
			sideNames.push(side.name);
			if (side.overflowPx > worstOverflow) worstOverflow = side.overflowPx;
		});
		items.push({
			elementId: elementId, tag: tag, label: truncate(cleanText(ownLabel, 44) || tag, 40),
			reason: reason, sides: sideNames.join(','), overflowPx: Math.round(worstOverflow)
		});
	}
	var seenIssueKeys = {};
	var items = [];
	function checkRectAgainstBounds(node, rect, bounds, reason, sideNames) {
		var sides = [];
		if (sideNames.left && rect.left < bounds.left - tolerance) sides.push({ name: 'left', overflowPx: bounds.left - rect.left });
		if (sideNames.top && rect.top < bounds.top - tolerance) sides.push({ name: 'top', overflowPx: bounds.top - rect.top });
		if (sideNames.right && rect.right > bounds.right + tolerance) sides.push({ name: 'right', overflowPx: rect.right - bounds.right });
		if (sideNames.bottom && rect.bottom > bounds.bottom + tolerance) sides.push({ name: 'bottom', overflowPx: rect.bottom - bounds.bottom });
		if (sides.length) addIssue(node, reason, rect, bounds, sides);
		return sides.length > 0;
	}
	var fullSides = { left: true, top: true, right: true, bottom: true };
	function inspectContentNode(node) {
		var tag = String(node.tagName || '').toLowerCase();
		if (tag === 'style' || tag === 'script' || tag === 'noscript') return false;
		if (visibleAreaElementIsHidden(node, freeRoot)) return false;
		if (visibleAreaElementIsAriaHidden(node, freeRoot)) return false;
		var isImage = tag === 'img' || (node.getAttribute && node.getAttribute('data-fl-image-area') === 'true');
		var isSvgWithText = tag === 'svg' && !!node.querySelector('text') && cleanText(node.textContent || '', 20).length > 0;
		if (!isImage && !isSvgWithText && !visibleAreaElementHasDirectText(node)) return false;
		var rect = node.getBoundingClientRect();
		if (!rect || !isFinite(rect.width) || !isFinite(rect.height) || (rect.width <= 0 && rect.height <= 0)) return false;
		_visibleAreaInfo.checked += 1;
		if (checkRectAgainstBounds(node, rect, frameRect, 'outside the frame', fullSides)) return true;
		var ancestor = node.parentElement;
		while (ancestor && ancestor !== freeRoot) {
			var ancestorStyle = null;
			try { ancestorStyle = window.getComputedStyle(ancestor); } catch (e) {}
			if (ancestorStyle) {
				var overflowX = String(ancestorStyle.overflowX || ancestorStyle.overflow || '').toLowerCase();
				var overflowY = String(ancestorStyle.overflowY || ancestorStyle.overflow || '').toLowerCase();
				var clipsX = overflowX === 'hidden' || overflowX === 'clip' || overflowX === 'auto' || overflowX === 'scroll';
				var clipsY = overflowY === 'hidden' || overflowY === 'clip' || overflowY === 'auto' || overflowY === 'scroll';
				if (clipsX || clipsY) {
					var ancestorRect = ancestor.getBoundingClientRect();
					if (ancestorRect && isFinite(ancestorRect.width) && ancestorRect.width > 0 && ancestorRect.height > 0) {
						if (checkRectAgainstBounds(node, rect, ancestorRect, 'clipped by a parent box', { left: clipsX, top: clipsY, right: clipsX, bottom: clipsY })) return true;
					}
				}
			}
			ancestor = ancestor.parentElement;
		}
		return false;
	}
	Array.prototype.forEach.call(freeRoot.querySelectorAll('[data-fl-element-id]'), inspectContentNode);
	Array.prototype.forEach.call(freeRoot.querySelectorAll('svg text'), function (svgTextNode) {
		if (!String(svgTextNode.textContent || '').replace(/\s+/g, '')) return;
		if (visibleAreaElementIsHidden(svgTextNode, freeRoot) || visibleAreaElementIsAriaHidden(svgTextNode, freeRoot)) return;
		var rect = svgTextNode.getBoundingClientRect();
		if (!rect || !isFinite(rect.width) || !isFinite(rect.height) || (rect.width <= 0 && rect.height <= 0)) return;
		_visibleAreaInfo.checked += 1;
		if (checkRectAgainstBounds(svgTextNode, rect, frameRect, 'outside the frame', fullSides)) return;
	});
	_visibleAreaInfo.count = items.length;
	_visibleAreaInfo.items = items.slice(0, 8);
	_visibleAreaInfo.samples = items.slice(0, 4).map(function (item) {
		return (item.label || item.elementId || item.tag) + ' (' + item.reason + (item.sides ? ': ' + item.sides : '') + ')';
	});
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
function measureFlyerTextOverlap() {
	_textOverlapInfo = { count: 0, lines: 0, samples: [], pairs: [] };
	var scaled = el('fl-scaled');
	if (!scaled || typeof document === 'undefined' || !document.createTreeWalker) return;
	var flyer = scaled.querySelector('.fl-flyer');
	if (!flyer) return;
	var scope = flyer.querySelector('.fl-free-root') || flyer.querySelector('.fl-inner');
	if (!scope) return;
	var scopeRect = scope.getBoundingClientRect();
	if (!scopeRect || !isFinite(scopeRect.width) || scopeRect.width <= 0 || scopeRect.height <= 0) return;
	function overlapElementId(element) {
		var current = element;
		while (current && current !== scope) {
			var foundId = freeElementIdOf(current);
			if (foundId) return foundId;
			current = current.parentElement;
		}
		return '';
	}
	function textElementIsVisuallyHidden(element, stopAt) {
		var current = element;
		while (current && current.nodeType === 1) {
			var currentStyle = null;
			try { currentStyle = window.getComputedStyle(current); } catch (e) { currentStyle = null; }
			if (currentStyle) {
				if (currentStyle.display === 'none' || currentStyle.visibility === 'hidden' || currentStyle.visibility === 'collapse') return true;
				var currentOpacity = parseFloat(currentStyle.opacity || '1');
				if (isFinite(currentOpacity) && currentOpacity <= 0.02) return true;
				var currentFontSize = parseFloat(currentStyle.fontSize || '0');
				if (isFinite(currentFontSize) && currentFontSize <= 0.01) return true;
			}
			if (current === stopAt) break;
			current = current.parentElement;
		}
		return false;
	}
	var entries = [];
	var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, null);
	var textNode = null;
	while ((textNode = walker.nextNode()) && entries.length < 240) {
		var cleaned = String(textNode.nodeValue || '').replace(/\s+/g, ' ').trim();
		if (!cleaned) continue;
		var parent = textNode.parentElement;
		if (!parent) continue;
		var tagName = String(parent.tagName || '').toLowerCase();
		if (tagName === 'script' || tagName === 'style' || tagName === 'svg' || tagName === 'noscript' || tagName === 'option' || tagName === 'select' || tagName === 'textarea') continue;
		if (parent.closest && parent.closest('svg')) continue;
		if (parent.closest && parent.closest('.fl-credit-line, .fl-credit-inline, .flb-credit-line, .fl-free-credit')) continue;
		if (textElementIsVisuallyHidden(parent, scope)) continue;
		var range = null;
		var rectList = [];
		try {
			range = document.createRange();
			range.selectNodeContents(textNode);
			rectList = Array.prototype.slice.call(range.getClientRects());
		} catch (e) { rectList = []; }
		if (!rectList.length) {
			var fallbackRect = parent.getBoundingClientRect();
			if (fallbackRect && fallbackRect.width > 2 && fallbackRect.height > 2) rectList = [fallbackRect];
		}
		rectList.forEach(function (rect, lineIndex) {
			if (!rect || rect.width <= 2 || rect.height <= 2) return;
			if (rect.bottom < scopeRect.top - 2 || rect.top > scopeRect.bottom + 2) return;
			if (rect.right < scopeRect.left - 2 || rect.left > scopeRect.right + 2) return;
			entries.push({
				element: parent,
				node: textNode,
				ariaHidden: !!(parent.closest && parent.closest('[aria-hidden="true"]')),
				text: cleanText(cleaned, 38),
				lineIndex: lineIndex,
				left: rect.left,
				top: rect.top,
				right: rect.right,
				bottom: rect.bottom,
				width: rect.width,
				height: rect.height,
				area: rect.width * rect.height
			});
		});
	}
	_textOverlapInfo.lines = entries.length;
	if (entries.length < 2) return;
	var overlaps = [];
	function overlapStats(entryA, entryB) {
		var left = Math.max(entryA.left, entryB.left);
		var right = Math.min(entryA.right, entryB.right);
		var top = Math.max(entryA.top, entryB.top);
		var bottom = Math.min(entryA.bottom, entryB.bottom);
		var width = right - left;
		var height = bottom - top;
		if (width <= 3 || height <= 3) return { width: 0, height: 0, area: 0 };
		return { width: width, height: height, area: width * height };
	}
	function addOverlap(entryA, entryB, reason, stats) {
		if (overlaps.length >= 8) return;
		_textOverlapInfo.count += 1;
		var overlapReason = reason || '';
		if (entryA.ariaHidden || entryB.ariaHidden) overlapReason = overlapReason ? overlapReason + ' + decorative text layer' : 'decorative text layer';
		var labelA = cleanText(entryA.text, 22) || 'text';
		var labelB = cleanText(entryB.text, 22) || 'text';
		_textOverlapInfo.samples.push(truncate(labelA + ' / ' + labelB, 60) + (overlapReason ? ' (' + overlapReason + ')' : ''));
		_textOverlapInfo.pairs.push({
			idA: overlapElementId(entryA.element),
			idB: overlapElementId(entryB.element),
			textA: labelA,
			textB: labelB,
			topA: entryA.top,
			bottomA: entryA.bottom,
			topB: entryB.top,
			bottomB: entryB.bottom,
			overlapWidth: stats ? stats.width : 0,
			overlapHeight: stats ? stats.height : 0,
			reason: overlapReason
		});
	}
	function elementsConflict(entryA, entryB) {
		if (entryA.element === entryB.element) return false;
		var aContainsB = !!(entryA.element.contains && entryA.element.contains(entryB.element));
		var bContainsA = !!(entryB.element.contains && entryB.element.contains(entryA.element));
		if (!aContainsB && !bContainsA) return true;
		var descendantEntry = aContainsB ? entryB : entryA;
		return !!descendantEntry.ariaHidden;
	}
	for (var i = 0; i < entries.length; i++) {
		for (var j = i + 1; j < entries.length; j++) {
			var entryA = entries[i];
			var entryB = entries[j];
			var sameNode = entryA.node === entryB.node;
			if (sameNode) {
				if (Math.abs(entryA.lineIndex - entryB.lineIndex) !== 1) continue;
				var lineStats = overlapStats(entryA, entryB);
				var smallerLineArea = Math.min(entryA.area, entryB.area);
				if (lineStats.area > 4 && lineStats.area > smallerLineArea * 0.2 && lineStats.width > Math.min(entryA.width, entryB.width) * 0.2 && lineStats.height > Math.min(entryA.height, entryB.height) * 0.2) addOverlap(entryA, entryB, 'stacked lines', lineStats);
				continue;
			}
			if (!elementsConflict(entryA, entryB)) continue;
			var stats = overlapStats(entryA, entryB);
			if (!stats.area) continue;
			var smallerArea = Math.min(entryA.area, entryB.area);
			if (smallerArea > 0 && stats.area / smallerArea <= 0.22) continue;
			if (stats.width <= Math.min(entryA.width, entryB.width) * 0.22 || stats.height <= Math.min(entryA.height, entryB.height) * 0.22) continue;
			addOverlap(entryA, entryB, '', stats);
		}
	}
}
function autoSeparateOverlappingTextElements() {
	if (!DB.flyer || !DB.flyer.freeDesign || !_textOverlapInfo || !_textOverlapInfo.pairs || !_textOverlapInfo.pairs.length) return 0;
	var stage = el('fl-stage');
	var flyer = stage ? stage.querySelector('.fl-flyer') : null;
	if (!flyer) return 0;
	var flyerRect = flyer.getBoundingClientRect();
	if (!flyerRect || !isFinite(flyerRect.width) || flyerRect.width <= 0) return 0;
	var fixedCount = 0;
	for (var attempt = 0; attempt < 2; attempt++) {
		if (!_textOverlapInfo || !_textOverlapInfo.count) break;
		var pair = null;
		var pairs = _textOverlapInfo.pairs || [];
		for (var i = 0; i < pairs.length; i++) {
			var candidatePair = pairs[i];
			if (!candidatePair || /stacked lines|decorative/.test(candidatePair.reason || '')) continue;
			if (!candidatePair.idA || !candidatePair.idB || candidatePair.idA === candidatePair.idB) continue;
			var overlapUnits = (Number(candidatePair.overlapHeight) || 0) / flyerRect.width * 100;
			if (overlapUnits > 8) continue;
			pair = candidatePair;
			break;
		}
		if (!pair) break;
		var beforeCount = _textOverlapInfo.count;
		var hadOverflow = !!(_overflowInfo && _overflowInfo.overflow);
		var overridesSnapshot = JSON.stringify(DB.flyer.freeOverrides || {});
		var overrides = normalizeFreeOverrides(DB.flyer.freeOverrides || {}, DB.flyer);
		var lowerId = (pair.topB + pair.bottomB) >= (pair.topA + pair.bottomA) ? pair.idB : pair.idA;
		var lowerOverride = Object.assign({}, overrides[lowerId] || {});
		var shiftUnits = Math.min(8, Math.max(0.75, (Number(pair.overlapHeight) || 0) / flyerRect.width * 100 + 0.75));
		lowerOverride.offsetYU = clampFreeOffsetU((Number(lowerOverride.offsetYU) || 0) + shiftUnits);
		var lowerNode = freeElementNodeById(freeRootForStage(), lowerId);
		if (lowerNode) {
			try {
				if (String(getComputedStyle(lowerNode).display || '').toLowerCase() === 'inline') lowerOverride.inlineBlock = true;
			} catch (e) {}
		}
		overrides[lowerId] = lowerOverride;
		DB.flyer.freeOverrides = overrides;
		renderAll();
		var overflowNow = !!(_overflowInfo && _overflowInfo.overflow);
		if (!_textOverlapInfo || _textOverlapInfo.count >= beforeCount || (!hadOverflow && overflowNow)) {
			if (overridesSnapshot && overridesSnapshot !== '{}') DB.flyer.freeOverrides = JSON.parse(overridesSnapshot);
			else delete DB.flyer.freeOverrides;
			renderAll();
			break;
		}
		fixedCount += 1;
		flyer = stage ? stage.querySelector('.fl-flyer') : null;
		flyerRect = flyer ? flyer.getBoundingClientRect() : flyerRect;
	}
	return fixedCount;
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
	var editor = el('fl-caption-editor');
	var textarea = el('fl-caption-text');
	var hashtagsInput = el('fl-caption-hashtags');
	var editButton = el('btn-edit-caption');
	var saveButton = document.querySelector('#fl-caption-editor [data-caption-act="save"]');
	if (!box) return;
	var hasFlyer = !!DB.flyer;
	var editable = canEditNow();
	if (!hasFlyer) _captionEditing = false;
	if (editButton) {
		editButton.style.display = (_captionEditing && hasFlyer) ? 'none' : '';
		editButton.disabled = !hasFlyer || !editable;
		editButton.title = hasFlyer ? 'Edit the post message and hashtags' : 'Design a flyer first';
	}
	if (editor) editor.hidden = !(_captionEditing && hasFlyer);
	box.hidden = !!(_captionEditing && hasFlyer);
	if (textarea) textarea.disabled = !editable;
	if (hashtagsInput) hashtagsInput.disabled = !editable;
	if (saveButton) saveButton.disabled = !editable;
	if (!hasFlyer) {
		box.innerHTML = '<span class="fl-caption-empty">No post message yet.</span>';
		return;
	}
	if (_captionEditing) return;
	var caption = DB.flyer.caption || '';
	var tags = (DB.flyer.hashtags || []).map(function (tag) { return '#' + tag; }).join(' ');
	if (!caption && !tags) {
		box.innerHTML = '<span class="fl-caption-empty">No post message - click Edit message or ask the AI to add one.</span>';
		return;
	}
	box.innerHTML = (caption ? formatMessageHtml(caption) : '') + (tags ? '<span class="fl-hashtags">' + esc(tags) + '</span>' : '');
}
function chatMessageHtml(message, options) {
	if (message.role === 'user') {
		return '<div class="fl-msg fl-msg-user"><div class="fl-msg-text">' + esc(message.text) + '</div></div>';
	}
	if (message.kind === 'agent-plan' && message.meta && message.meta.agentPlan) return agentPlanMessageHtml(message.meta.agentPlan, options);
	if (message.kind === 'scope-review' && message.meta && message.meta.scopePlan) return scopeReviewMessageHtml(message.meta.scopePlan);
	var classes = 'fl-msg fl-msg-ai';
	if (message.kind === 'build') classes += ' is-build';
	if (message.isError) classes += ' is-error';
	var html = '<div class="' + classes + '">';
	if (message.kind === 'build') {
		var metaBits = [];
		if (message.meta && message.meta.palette) metaBits.push(paletteName(message.meta.palette));
		html += '<div class="fl-msg-build-tag">✦ Flyer updated' + (metaBits.length ? ' · ' + esc(metaBits.join(' · ')) : '') + '</div>';
	}
	html += '<div class="fl-msg-text">' + esc(message.text) + '</div>';
	if (message.isError && options && options.showRetry && latestUserPromptEntry()) html += '<div class="fl-msg-retry">' + rerunPromptButtonHtml() + '</div>';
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
	var latestFailure = null;
	var lastUserMessageIndex = -1;
	for (var userMessageIndex = 0; userMessageIndex < CHAT.messages.length; userMessageIndex++) {
		if (CHAT.messages[userMessageIndex] && CHAT.messages[userMessageIndex].role === 'user') lastUserMessageIndex = userMessageIndex;
	}
	for (var outcomeIndex = lastUserMessageIndex + 1; outcomeIndex < CHAT.messages.length; outcomeIndex++) {
		var outcomeMessage = CHAT.messages[outcomeIndex];
		if (!outcomeMessage) continue;
		if (outcomeMessage.isError) { latestFailure = { index: outcomeIndex, kind: 'error' }; continue; }
		if (outcomeMessage.kind === 'agent-plan' && outcomeMessage.meta && outcomeMessage.meta.agentPlan) {
			var planStatus = outcomeMessage.meta.agentPlan.status;
			if (planStatus === 'failed') {
				var nextOutcome = CHAT.messages[outcomeIndex + 1];
				if (!(nextOutcome && nextOutcome.role === 'ai' && nextOutcome.isError)) latestFailure = { index: outcomeIndex, kind: 'plan' };
			} else if (planStatus === 'running' || planStatus === 'pending' || planStatus === 'completed' || planStatus === 'needs-input') {
				latestFailure = null;
			}
			continue;
		}
		if (outcomeMessage.role === 'ai' && outcomeMessage.kind !== 'agent-plan') latestFailure = null;
	}
	var hasRetryPrompt = !!latestUserPromptEntry();
	CHAT.messages.forEach(function (message, index) {
		html += chatMessageHtml(message, { showRetry: hasRetryPrompt && !!latestFailure && latestFailure.index === index });
	});
	if (_aiBusy) {
		html += '<div class="fl-msg fl-msg-ai fl-thinking" id="fl-thinking"><span class="fl-thinking-dots"><i></i><i></i><i></i></span>' +
			'<span id="fl-thinking-text">' + esc(_aiStageText || 'Designing your flyer…') + '</span></div>';
	}
	box.innerHTML = html;
	var pageTag = el('fl-chat-page-tag');
	if (pageTag) {
		var pagesForTag = Array.isArray(DB.pages) ? DB.pages : [];
		if (pagesForTag.length > 1) {
			pageTag.textContent = activePage().name;
			pageTag.title = 'This chat belongs to ' + activePage().name;
			pageTag.hidden = false;
		} else {
			pageTag.textContent = '';
			pageTag.title = '';
			pageTag.hidden = true;
		}
	}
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
	['btn-export-pdf', 'btn-export-pdf-link', 'btn-export-png', 'btn-download-html', 'btn-copy-html', 'btn-copy-embed-html', 'btn-copy-caption'].forEach(function (id) {
		var button = el(id);
		if (button) button.disabled = !hasFlyer || _exportBusy;
	});
	var exportTrigger = el('fl-export-trigger');
	if (exportTrigger) exportTrigger.disabled = !hasFlyer || _exportBusy;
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
	_toastTimer = setTimeout(function () { toast.style.display = 'none'; }, severity === 'warning' || severity === 'error' ? 6500 : 3200);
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
	_sharedPhotoDeleteId = '';
	_sharedMemoryDraft = null;
	_sharedModalTab = 'photos';
	_altRenameId = '';
	_designStatus = '';
	_webPageImportRequestToken += 1;
	_webPageImportBusy = false;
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
/* ══ Web page import: read a public page and build a flyer from its content ══ */
var WEBPAGE_IMPORT_MAX_BYTES = 900000;
var WEBPAGE_IMPORT_TEXT_LIMIT = 6000;
var WEBPAGE_IMPORT_PROMPT_LIMIT = 3850;

function normalizeImportablePageUrl(rawValue) {
	var text = cleanText(rawValue, 2000);
	if (!text) return '';
	if (/^www\./i.test(text)) text = 'https://' + text;
	else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text) && !/\s/.test(text) && text.indexOf('.') > 0) text = 'https://' + text;
	var safe = safeUrl(text);
	if (!safe || !/^https?:\/\//i.test(safe)) return '';
	return safe;
}
function resolveWebPageUrl(rawValue, baseUrl) {
	var value = cleanText(rawValue, 2000);
	if (!value) return '';
	try {
		var resolved = baseUrl ? new URL(value, baseUrl).href : new URL(value).href;
		return /^https?:\/\//i.test(resolved) ? resolved : '';
	} catch (e) {
		return /^https?:\/\//i.test(value) ? value : '';
	}
}
function webPageHostLabel(url) {
	try { return new URL(url).host || ''; } catch (e) { return ''; }
}
function cleanWebPageMetaContent(doc, selector) {
	var node = doc.querySelector(selector);
	var value = node ? (node.getAttribute('content') || '') : '';
	return cleanText(value, 400);
}
function collectWebPageHeadings(doc) {
	var primaryHeadings = [];
	var secondaryHeadings = [];
	var seenHeadings = {};
	function isNoiseHeading(node) {
		return !!(node.closest && node.closest('nav, header, footer, aside, template, [aria-hidden="true"]'));
	}
	Array.prototype.forEach.call(doc.querySelectorAll('h1'), function (node) {
		if (isNoiseHeading(node)) return;
		var headingText = cleanText(node.textContent || '', 140);
		if (!headingText) return;
		var headingKey = 'h1:' + headingText.toLowerCase();
		if (seenHeadings[headingKey]) return;
		seenHeadings[headingKey] = true;
		if (primaryHeadings.length < 3) primaryHeadings.push(headingText);
	});
	Array.prototype.forEach.call(doc.querySelectorAll('h2, h3'), function (node) {
		if (isNoiseHeading(node)) return;
		var headingText = cleanText(node.textContent || '', 140);
		if (!headingText) return;
		var tagName = String(node.tagName || '').toLowerCase();
		var headingKey = tagName + ':' + headingText.toLowerCase();
		if (seenHeadings[headingKey]) return;
		seenHeadings[headingKey] = true;
		if (secondaryHeadings.length < 12) secondaryHeadings.push(headingText);
	});
	return { h1: primaryHeadings, headings: secondaryHeadings };
}
function collectWebPageLinks(doc, baseUrl) {
	var links = [];
	var seenLinks = {};
	Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (anchor) {
		if (links.length >= 14) return;
		var rawHref = String(anchor.getAttribute('href') || '').trim();
		var absoluteUrl = '';
		if (/^(mailto:|tel:)/i.test(rawHref)) absoluteUrl = rawHref;
		else absoluteUrl = resolveWebPageUrl(rawHref, baseUrl);
		if (!absoluteUrl) return;
		if (/^https?:\/\//i.test(absoluteUrl) && /\.(?:jpg|jpeg|png|gif|webp|svg|pdf|zip|mp4)(?:[?#]|$)/i.test(absoluteUrl) && !/register|ticket|book/i.test(absoluteUrl)) return;
		var linkKey = absoluteUrl.toLowerCase();
		if (seenLinks[linkKey]) return;
		var label = cleanText(anchor.textContent || anchor.getAttribute('aria-label') || '', 90);
		if (!label) return;
		seenLinks[linkKey] = true;
		links.push(label + ' - ' + absoluteUrl);
	});
	return links;
}
function formatWebPageAddress(address) {
	if (!address) return '';
	if (typeof address === 'string') return cleanText(address, 180);
	if (Array.isArray(address)) {
		return address.slice(0, 3).map(function (item) { return formatWebPageAddress(item); }).filter(Boolean).join(' / ');
	}
	if (typeof address !== 'object') return '';
	var countryValue = address.addressCountry;
	if (countryValue && typeof countryValue === 'object') countryValue = countryValue.name || '';
	var parts = [
		cleanText(address.streetAddress || '', 100),
		cleanText(address.addressLocality || '', 60),
		cleanText(address.addressRegion || '', 60),
		cleanText(address.postalCode || '', 30),
		cleanText(countryValue || '', 60)
	].filter(Boolean);
	return parts.join(', ');
}
function collectWebPageJsonLdFacts(doc, baseUrl) {
	var facts = [];
	var seenFacts = {};
	function addFact(label, value, maxLength) {
		if (facts.length >= 16) return;
		var displayValue = value;
		if (Array.isArray(displayValue)) displayValue = displayValue.slice(0, 4).join(', ');
		var valueText = cleanText(displayValue === null || displayValue === undefined ? '' : String(displayValue), maxLength || 160);
		if (!valueText) return;
		var factText = label + ': ' + valueText;
		var factKey = factText.toLowerCase();
		if (seenFacts[factKey]) return;
		seenFacts[factKey] = true;
		facts.push(factText);
	}
	function inspectOffer(offer) {
		if (!offer || typeof offer !== 'object' || facts.length >= 16) return;
		var priceValue = offer.price;
		if (priceValue === undefined || priceValue === null || String(priceValue).trim() === '') {
			if (offer.lowPrice !== undefined && offer.lowPrice !== null) priceValue = offer.lowPrice;
			else if (offer.highPrice !== undefined && offer.highPrice !== null) priceValue = offer.highPrice;
		}
		if (priceValue !== undefined && priceValue !== null && String(priceValue).trim() !== '') {
			addFact('Offer price', String(priceValue) + (offer.priceCurrency ? ' ' + offer.priceCurrency : ''), 80);
		}
		if (offer.name) addFact('Offer name', offer.name, 100);
		if (offer.description) addFact('Offer details', offer.description, 160);
		if (offer.availability) addFact('Availability', String(offer.availability).replace(/^https?:\/\/schema\.org\//i, ''), 80);
		if (offer.validThrough) addFact('Offer valid through', offer.validThrough, 60);
		if (offer.url) {
			var offerUrl = resolveWebPageUrl(offer.url, baseUrl);
			if (offerUrl) addFact('Offer URL', offerUrl, 180);
		}
	}
	function inspectThing(thing, depth) {
		if (!thing || typeof thing !== 'object' || depth > 4 || facts.length >= 16) return;
		if (Array.isArray(thing)) {
			thing.slice(0, 6).forEach(function (item) { inspectThing(item, depth + 1); });
			return;
		}
		if (thing['@graph']) inspectThing(thing['@graph'], depth + 1);
		var typeValue = thing['@type'];
		if (typeValue) addFact('Schema type', Array.isArray(typeValue) ? typeValue.join('/') : String(typeValue), 60);
		if (thing.name) addFact('Name', thing.name, 110);
		if (thing.description) addFact('Description', thing.description, 220);
		if (thing.startDate) addFact('Start date', thing.startDate, 60);
		if (thing.endDate) addFact('End date', thing.endDate, 60);
		if (thing.eventStatus) addFact('Event status', String(thing.eventStatus).replace(/^https?:\/\/schema\.org\//i, ''), 60);
		if (thing.telephone) addFact('Phone', thing.telephone, 80);
		if (thing.email) addFact('Email', thing.email, 100);
		if (thing.priceRange) addFact('Price range', thing.priceRange, 60);
		if (thing.url) {
			var schemaUrl = resolveWebPageUrl(thing.url, baseUrl);
			if (schemaUrl) addFact('URL', schemaUrl, 180);
		}
		var addressText = formatWebPageAddress(thing.address);
		if (addressText) addFact('Address', addressText, 180);
		if (thing.location) {
			if (Array.isArray(thing.location)) {
				thing.location.slice(0, 2).forEach(function (locationItem) {
					if (locationItem && typeof locationItem === 'object') {
						if (locationItem.name) addFact('Location', locationItem.name, 120);
						var locationAddress = formatWebPageAddress(locationItem.address);
						if (locationAddress) addFact('Location address', locationAddress, 180);
					}
				});
			} else if (typeof thing.location === 'object') {
				if (thing.location.name) addFact('Location', thing.location.name, 120);
				var placeAddress = formatWebPageAddress(thing.location.address);
				if (placeAddress) addFact('Location address', placeAddress, 180);
			} else {
				addFact('Location', thing.location, 160);
			}
		}
		if (thing.offers) {
			var offerList = Array.isArray(thing.offers) ? thing.offers.slice(0, 3) : [thing.offers];
			offerList.forEach(function (offer) { inspectOffer(offer); });
		}
		if (thing.organizer) {
			if (typeof thing.organizer === 'string') addFact('Organizer', thing.organizer, 100);
			else if (thing.organizer.name) addFact('Organizer', thing.organizer.name, 100);
		}
		if (thing.performer) {
			if (typeof thing.performer === 'string') addFact('Performer', thing.performer, 100);
			else if (thing.performer.name) addFact('Performer', thing.performer.name, 100);
		}
		if (thing.aggregateRating && thing.aggregateRating.ratingValue) {
			addFact('Rating', thing.aggregateRating.ratingValue + (thing.aggregateRating.reviewCount ? ' (' + thing.aggregateRating.reviewCount + ' reviews)' : ''), 80);
		}
		if (thing.openingHours) addFact('Opening hours', thing.openingHours, 120);
		if (thing.servesCuisine) addFact('Cuisine', thing.servesCuisine, 80);
		if (thing.award) addFact('Award', thing.award, 120);
	}
	var scripts = doc.querySelectorAll('script[type="application/ld+json"]');
	for (var i = 0; i < scripts.length && i < 4 && facts.length < 16; i++) {
		var scriptText = String(scripts[i].textContent || '').trim();
		if (!scriptText) continue;
		try {
			var parsed = JSON.parse(scriptText);
			inspectThing(parsed, 0);
		} catch (e) {}
	}
	return facts;
}
function extractWebPageFlyerBrief(rawHtml, sourceUrl) {
	var brief = {
		ok: false,
		url: normalizeImportablePageUrl(sourceUrl) || cleanText(sourceUrl, 1000),
		host: '',
		title: '',
		description: '',
		siteName: '',
		language: '',
		canonical: '',
		ogImage: '',
		h1: [],
		headings: [],
		text: '',
		links: [],
		jsonLdFacts: []
	};
	if (!rawHtml || typeof DOMParser === 'undefined') return brief;
	var doc = null;
	try { doc = new DOMParser().parseFromString(String(rawHtml), 'text/html'); } catch (e) { doc = null; }
	if (!doc || !doc.documentElement) return brief;
	var baseUrl = brief.url;
	var canonicalNode = doc.querySelector('link[rel="canonical"]');
	if (canonicalNode) {
		var canonicalUrl = resolveWebPageUrl(canonicalNode.getAttribute('href'), baseUrl);
		if (canonicalUrl) brief.canonical = canonicalUrl;
	}
	brief.language = cleanText(doc.documentElement.getAttribute('lang') || '', 30);
	var headingGroups = collectWebPageHeadings(doc);
	brief.h1 = headingGroups.h1;
	brief.headings = headingGroups.headings;
	var docTitle = cleanText(doc.title || '', 180);
	var ogTitle = cleanWebPageMetaContent(doc, 'meta[property="og:title"]') || cleanWebPageMetaContent(doc, 'meta[name="twitter:title"]');
	brief.title = cleanText(ogTitle || docTitle || brief.h1[0] || '', 180);
	brief.description = cleanText(
		cleanWebPageMetaContent(doc, 'meta[name="description"]') ||
		cleanWebPageMetaContent(doc, 'meta[property="og:description"]') ||
		cleanWebPageMetaContent(doc, 'meta[name="twitter:description"]'),
		360
	);
	brief.siteName = cleanText(cleanWebPageMetaContent(doc, 'meta[property="og:site_name"]') || webPageHostLabel(brief.url), 120);
	var imageCandidate = cleanWebPageMetaContent(doc, 'meta[property="og:image"]') ||
		cleanWebPageMetaContent(doc, 'meta[property="og:image:secure_url"]') ||
		cleanWebPageMetaContent(doc, 'meta[name="twitter:image"]');
	if (!imageCandidate) {
		var imageLink = doc.querySelector('link[rel="image_src"]');
		if (imageLink) imageCandidate = imageLink.getAttribute('href') || '';
	}
	if (!imageCandidate) {
		var firstImage = doc.querySelector('main img[src], article img[src], body img[src]');
		if (firstImage) imageCandidate = firstImage.getAttribute('src') || '';
	}
	var resolvedImage = resolveWebPageUrl(imageCandidate, baseUrl);
	if (resolvedImage && safeImageUrl(resolvedImage)) brief.ogImage = resolvedImage;
	brief.jsonLdFacts = collectWebPageJsonLdFacts(doc, baseUrl);
	brief.links = collectWebPageLinks(doc, baseUrl);
	var bodyClone = doc.body ? doc.body.cloneNode(true) : null;
	if (bodyClone) {
		Array.prototype.forEach.call(
			bodyClone.querySelectorAll('script, style, noscript, svg, canvas, iframe, template, nav, header, footer, aside, form, button, select, textarea, [aria-hidden="true"]'),
			function (node) { if (node.parentNode) node.parentNode.removeChild(node); }
		);
		var contentRoot = bodyClone.querySelector('main') || bodyClone.querySelector('article') || bodyClone;
		var normalizedText = String(contentRoot.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim();
		if (normalizedText.length < 200) {
			var fallbackText = String(bodyClone.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim();
			if (fallbackText.length > normalizedText.length) normalizedText = fallbackText;
		}
		if (normalizedText) brief.text = normalizedText;
	}
	if (brief.text.length > WEBPAGE_IMPORT_TEXT_LIMIT) brief.text = brief.text.slice(0, WEBPAGE_IMPORT_TEXT_LIMIT).trim() + '...';
	brief.host = webPageHostLabel(brief.url);
	brief.ok = !!(brief.title || brief.text || brief.h1.length || brief.jsonLdFacts.length);
	return brief;
}
function buildWebPageFlyerPrompt(brief, extraDetails) {
	if (!brief || !brief.ok) return '';
	var lines = [];
	lines.push('WEB PAGE FLYER IMPORT: create a NEW flyer directly from the real web page details below.');
	lines.push('Use the current target format and active design mode rules from this prompt. Replace the current flyer with a fresh design for this page; do not keep facts from an earlier flyer unless they also appear below.');
	lines.push('Source URL: ' + cleanText(brief.url, 260));
	if (brief.title) lines.push('Page title: ' + cleanText(brief.title, 170));
	if (brief.description) lines.push('Page description: ' + cleanText(brief.description, 330));
	if (brief.siteName) lines.push('Site name: ' + cleanText(brief.siteName, 110));
	if (brief.language) lines.push('Page language: ' + cleanText(brief.language, 20));
	if (extraDetails) lines.push('Extra details from the operator (use these too; they override the page if they conflict): ' + cleanText(extraDetails, 600));
	lines.push('Grounding rule: use ONLY facts from this page and the operator details. Never invent dates, prices, phone numbers, addresses, names, awards, percentages or claims. Omit any detail that is not present.');
	lines.push('Output rule: return a complete build JSON object with action "build" for the target format. Write caption and hashtags for a social post about this page in addition to the flyer fields.');
	function currentLength() { return lines.join('\n').length; }
	if (brief.jsonLdFacts && brief.jsonLdFacts.length) {
		lines.push('Structured page facts (JSON-LD):');
		brief.jsonLdFacts.forEach(function (fact) {
			var factLine = '- ' + cleanText(fact, 160);
			if (currentLength() + factLine.length < 2300 && lines.length < 38) lines.push(factLine);
		});
	}
	if (brief.h1 && brief.h1.length) {
		var mainHeadingLine = 'Main heading: ' + brief.h1.map(function (heading) { return cleanText(heading, 120); }).join(' | ');
		if (currentLength() + mainHeadingLine.length < 2600) lines.push(mainHeadingLine);
	}
	if (brief.headings && brief.headings.length) {
		var headingLine = 'Page headings: ' + brief.headings.slice(0, 10).map(function (heading) { return cleanText(heading, 100); }).join(' | ');
		if (currentLength() + headingLine.length < 2800) lines.push(headingLine);
	}
	if (brief.links && brief.links.length) {
		lines.push('Page links:');
		brief.links.slice(0, 10).forEach(function (link) {
			var linkLine = '- ' + cleanText(link, 160);
			if (currentLength() + linkLine.length < 3100 && lines.length < 60) lines.push(linkLine);
		});
	}
	var promptText = lines.join('\n');
	var pageTextHeader = '\nPage text: ';
	var remainingLength = WEBPAGE_IMPORT_PROMPT_LIMIT - promptText.length - pageTextHeader.length;
	if (brief.text && remainingLength > 140) {
		var bodySlice = brief.text.slice(0, Math.max(0, remainingLength - 3)).trim();
		if (brief.text.length > bodySlice.length) {
			var lastSpaceIndex = bodySlice.lastIndexOf(' ');
			if (lastSpaceIndex > bodySlice.length * 0.7) bodySlice = bodySlice.slice(0, lastSpaceIndex).trim();
			bodySlice += '...';
		}
		promptText += pageTextHeader + bodySlice;
	}
	return promptText;
}
function webPageImportErrorMessage(errorCode, result, url) {
	var host = webPageHostLabel(url);
	if (errorCode === 'not_configured') return 'The CMS file relay is not enabled on this field. Turn on "Enable Large-file Download" (allowFileFetch) in the field settings.';
	if (errorCode === 'blocked_host') return 'The CMS blocked ' + (host || 'this host') + '. Ask the admin to add ' + (host || 'the host') + ' to the File Fetch hosts list (or turn on Allow All File Fetch Hosts).';
	if (errorCode === 'http_error') {
		var status = result && result.status ? 'HTTP ' + result.status : 'an error';
		return 'The page returned ' + status + '. Check that the URL opens publicly in a browser.';
	}
	if (errorCode === 'too_large') return 'The page is larger than the relay limit. Try a smaller page or a specific event page.';
	if (errorCode === 'timeout') return 'The page took too long to load. Try again.';
	if (errorCode === 'invalid_url') return 'Enter a full public page URL starting with https://.';
	if (errorCode === 'empty' || errorCode === 'not_html') return 'The URL did not return readable HTML. Enter the public page URL, not an image or file.';
	return 'Could not load the page' + (errorCode ? ' (' + errorCode + ')' : '') + '. Check the URL and the CMS file fetch allowlist.';
}
function setWebPageImportBusy(busy) {
	_webPageImportBusy = !!busy;
	var submitButton = el('fl-webpage-submit');
	if (submitButton) {
		submitButton.disabled = !!busy;
		submitButton.textContent = busy ? 'Reading page...' : 'Build flyer';
	}
	var urlInput = el('fl-webpage-url');
	if (urlInput) urlInput.disabled = !!busy;
	var extraInput = el('fl-webpage-extra');
	if (extraInput) extraInput.disabled = !!busy;
	var statusLine = el('fl-webpage-status');
	if (statusLine) statusLine.textContent = busy ? 'Fetching the page and drafting the flyer...' : '';
}
function showWebPageImportError(message) {
	var errorBox = el('fl-webpage-error');
	if (!errorBox) { if (message) notify(message, 'warning'); return; }
	errorBox.textContent = String(message || '');
	errorBox.hidden = !message;
}
function openWebPageImportModal() {
	if (!canEditNow()) { notify('Read-only mode - the flyer cannot be changed.', 'warning'); return; }
	if (leftPanelWorkInProgress()) { notify('The AI is still designing - wait a moment.', 'info'); return; }
	_webPageImportRequestToken += 1;
	_webPageImportBusy = false;
	var format = formatById(DB.format);
	_modalClickHandler = function (target) {
		var act = target.getAttribute('data-modal-act');
		if (act === 'close') { closeModal(); return; }
		if (act === 'webpage-import') { submitWebPageImport(); return; }
	};
	openModal(
		'<div class="fl-modal-head"><div class="fl-modal-title">Build a flyer from a web page</div>' +
		'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="close" aria-label="Close">✕</button></div>' +
		'<p class="fl-modal-sub">Paste a public event, offer or business page. The tool reads its text and facts, then asks the AI to design the flyer directly from that content.</p>' +
		'<div class="fl-webpage-form">' +
		'<label class="fl-webpage-label" for="fl-webpage-url">Page URL</label>' +
		'<input class="fl-webpage-input" id="fl-webpage-url" type="url" placeholder="https://example.com/open-day" autocomplete="off" spellcheck="false">' +
		'<label class="fl-webpage-label" for="fl-webpage-extra">Extra details (optional)</label>' +
		'<textarea class="fl-webpage-input" id="fl-webpage-extra" rows="3" maxlength="600" placeholder="Anything missing or different on the page: price, date, phone, registration link..."></textarea>' +
		'<div class="fl-webpage-hint">Uses the current target format: <strong>' + esc(format.name) + '</strong> (' + format.w + ' × ' + format.h + ' px). The page is fetched through the CMS file relay, so allow its host in File Fetch settings.</div>' +
		'<div class="fl-webpage-status" id="fl-webpage-status" role="status"></div>' +
		'<div class="fl-webpage-error" id="fl-webpage-error" role="alert" hidden></div>' +
		'</div>' +
		'<div class="fl-modal-actions"><button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="close">Cancel</button>' +
		'<button type="button" class="fl-btn fl-btn-primary fl-btn-sm" id="fl-webpage-submit" data-modal-act="webpage-import">Build flyer</button></div>'
	);
	var urlInput = el('fl-webpage-url');
	if (urlInput) {
		urlInput.addEventListener('keydown', function (event) {
			if (event.key === 'Enter') { event.preventDefault(); submitWebPageImport(); }
		});
		setTimeout(function () { try { urlInput.focus(); } catch (e) {} }, 20);
	}
}
function submitWebPageImport() {
	if (_webPageImportBusy) return;
	if (!canEditNow()) { showWebPageImportError('Read-only mode - the flyer cannot be changed.'); return; }
	if (leftPanelWorkInProgress()) { showWebPageImportError('The AI is still designing - wait a moment.'); return; }
	var urlInput = el('fl-webpage-url');
	var pageUrl = normalizeImportablePageUrl(urlInput ? urlInput.value : '');
	if (!pageUrl) {
		showWebPageImportError('Enter a full public page URL starting with https://.');
		if (urlInput) { try { urlInput.focus(); } catch (e) {} }
		return;
	}
	var extraInput = el('fl-webpage-extra');
	var extraDetails = cleanText(extraInput ? extraInput.value : '', 600);
	showWebPageImportError('');
	var requestToken = ++_webPageImportRequestToken;
	setWebPageImportBusy(true);
	requestBinaryThroughCms(pageUrl, WEBPAGE_IMPORT_MAX_BYTES, 25000, 'flyer-page:' + pageUrl, function (errorCode, result) {
		if (requestToken !== _webPageImportRequestToken) return;
		if (errorCode) {
			setWebPageImportBusy(false);
			showWebPageImportError(webPageImportErrorMessage(errorCode, result, pageUrl));
			return;
		}
		if (result && result.status && result.status >= 400) {
			setWebPageImportBusy(false);
			showWebPageImportError(webPageImportErrorMessage('http_error', result, pageUrl));
			return;
		}
		var contentType = String((result && result.contentType) || '').toLowerCase();
		if (contentType && !/html|xml|text\/plain/.test(contentType)) {
			setWebPageImportBusy(false);
			showWebPageImportError('The URL returned ' + contentType.split(';')[0] + ' instead of an HTML web page. Enter the public page URL, not an image or file.');
			return;
		}
		var pageHtml = binaryResultText(result);
		if (!pageHtml || !pageHtml.trim()) {
			setWebPageImportBusy(false);
			showWebPageImportError(webPageImportErrorMessage('empty', result, pageUrl));
			return;
		}
		var brief = extractWebPageFlyerBrief(pageHtml, pageUrl);
		if (!brief.ok) {
			setWebPageImportBusy(false);
			showWebPageImportError('No readable content was found on that page. Open the public page URL directly, or try a page with the event details.');
			return;
		}
		var pagePrompt = buildWebPageFlyerPrompt(brief, extraDetails);
		if (!pagePrompt) {
			setWebPageImportBusy(false);
			showWebPageImportError('Could not prepare the flyer request from this page.');
			return;
		}
		if (brief.ogImage && !_pendingImage) {
			try { setPendingPhoto({ url: brief.ogImage, name: brief.title || 'Page image', creditRequired: false }, false); } catch (e) {}
		}
		_webPageImportRequestToken += 1;
		_webPageImportBusy = false;
		closeModal();
		var displayLabel = 'Build a flyer from web page: ' + (brief.title || brief.host || pageUrl) + (extraDetails ? ' - extra details included' : '');
		sendChatMessage(pagePrompt, displayLabel);
	});
}
function restoreHistoryEntry(id) {
	return restoreSavedVersion(id);
}

/* ══ Saved versions and alternatives ══
   Versions are explicit preserved snapshots (name, date, design state) that stay
   until deleted. Alternatives are named designs for the same flyer project:
   the active alternative mirrors DB.flyer, switching saves the current design
   back to its slot first, and "same data" alternatives keep every content
   field while changing only the visual design. */
var SHARED_FLYER_DATA_FIELDS = ['headline', 'subheadline', 'kicker', 'badge', 'highlight', 'points', 'facts', 'offer', 'cta', 'links', 'contact', 'image', 'footer', 'caption', 'hashtags'];

function autoVersionLabelForPages(pages, activePageId) {
	var active = null;
	var firstWithFlyer = null;
	(Array.isArray(pages) ? pages : []).forEach(function (page) {
		if (!page) return;
		if (page.id === activePageId && page.flyer) active = page;
		if (!firstWithFlyer && page.flyer) firstWithFlyer = page;
	});
	var sourcePage = active || firstWithFlyer || (Array.isArray(pages) ? pages[0] : null);
	var headline = sourcePage && sourcePage.flyer ? cleanText(sourcePage.flyer.headline, 48) : '';
	var base = headline || 'Flyer';
	var count = Array.isArray(pages) ? pages.length : 0;
	return count > 1 ? base + ' - ' + count + ' pages' : base;
}
function normalizeSavedVersion(raw, fallbackFormat) {
	if (!raw || typeof raw !== 'object') return null;
	var pages = normalizePages(raw.pages, fallbackFormat, false);
	if (!pages.length || !pages.some(function (page) { return !!page.flyer; })) return null;
	var activePageId = pages.some(function (page) { return page.id === raw.activePageId; }) ? String(raw.activePageId) : pages[0].id;
	return {
		id: cleanText(raw.id, 60) || uid('ver'),
		name: cleanText(raw.name || raw.label, 80) || autoVersionLabelForPages(pages, activePageId),
		at: cleanText(raw.at, 40) || nowIso(),
		by: {
			userId: cleanText(raw.by && raw.by.userId, 80),
			userName: cleanText(raw.by && raw.by.userName, 80)
		},
		source: 'auto',
		activePageId: activePageId,
		pages: pages
	};
}
function serializedByteSize(value) {
	var text = '';
	try { text = JSON.stringify(value || []); } catch (e) { return 0; }
	try { if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length; } catch (e) {}
	return text.length * 2;
}
function pruneVersionEntries(entries) {
	var list = Array.isArray(entries) ? entries.slice(0) : [];
	while (list.length > AUTO_VERSION_MAX) list.pop();
	while (list.length > 1 && serializedByteSize(list) > AUTO_VERSION_BYTES_MAX) list.pop();
	return list;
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
	return pruneVersionEntries(out);
}
function normalizeAlternativeEntry(raw, fallbackFormat, fallbackName) {
	if (!raw || typeof raw !== 'object') return null;
	var entryFormat = FORMATS.some(function (f) { return f.id === raw.format; }) ? String(raw.format) : (FORMATS.some(function (f) { return f.id === fallbackFormat; }) ? fallbackFormat : DEFAULT_FORMAT_ID);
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
	DB.paletteChoice = PALETTE_IDS.indexOf(String(snapshot.paletteChoice || '')) > -1 ? String(snapshot.paletteChoice) : '';
	DB.flyer = normalized;
	_pendingImage = null;
	_elementSelection = null;
	_multiSelectionFreeIds = [];
	_captionEditing = false;
	resetChatPlaceholder();
	resetDesignUndoHistory();
	return true;
}
/* ══ Design undo / redo history (previous and next design versions) ══ */
function captureDesignUndoSnapshot() {
	return {
		format: FORMATS.some(function (format) { return format.id === DB.format; }) ? DB.format : formatById(DB.format).id,
		flyerFormat: DB.flyerFormat || '',
		paletteChoice: DB.paletteChoice || '',
		flyer: DB.flyer ? cloneSharedValue(DB.flyer) : null
	};
}
function designUndoSnapshotKey(snapshot) {
	return snapshot ? JSON.stringify(snapshot) : '';
}
function resetDesignUndoHistory() {
	_designUndoStack = [];
	_designRedoStack = [];
	_lastCommittedDesignSnapshotKey = designUndoSnapshotKey(captureDesignUndoSnapshot());
	updateUndoRedoButtons();
}
function recordDesignUndoSnapshotIfChanged() {
	if (_designUndoRestoreInProgress) return false;
	var currentSnapshot = captureDesignUndoSnapshot();
	var currentKey = designUndoSnapshotKey(currentSnapshot);
	if (currentKey === _lastCommittedDesignSnapshotKey) return false;
	if (_lastCommittedDesignSnapshotKey !== null && _lastCommittedDesignSnapshotKey !== undefined) {
		var previousSnapshot = null;
		try { previousSnapshot = JSON.parse(_lastCommittedDesignSnapshotKey); } catch (e) { previousSnapshot = null; }
		if (previousSnapshot) {
			_designUndoStack.push(previousSnapshot);
			if (_designUndoStack.length > DESIGN_UNDO_STEP_MAX) _designUndoStack.shift();
		}
		_designRedoStack = [];
	}
	_lastCommittedDesignSnapshotKey = currentKey;
	updateUndoRedoButtons();
	return true;
}
function applyDesignUndoSnapshot(snapshot) {
	if (!snapshot || typeof snapshot !== 'object') return false;
	_designUndoRestoreInProgress = true;
	var restored = false;
	if (snapshot.flyer) {
		var restoredFormat = FORMATS.some(function (format) { return format.id === snapshot.format; }) ? snapshot.format : DB.format;
		var normalizedFlyer = normalizeFlyerSpec(snapshot.flyer, restoredFormat);
		if (normalizedFlyer) {
			DB.format = restoredFormat;
			DB.flyerFormat = FORMATS.some(function (format) { return format.id === snapshot.flyerFormat; }) ? snapshot.flyerFormat : restoredFormat;
			DB.paletteChoice = PALETTE_IDS.indexOf(String(snapshot.paletteChoice || '')) > -1 ? snapshot.paletteChoice : '';
			DB.flyer = normalizedFlyer;
			restored = true;
		}
	} else {
		DB.format = FORMATS.some(function (format) { return format.id === snapshot.format; }) ? snapshot.format : DB.format;
		DB.flyerFormat = '';
		DB.paletteChoice = PALETTE_IDS.indexOf(String(snapshot.paletteChoice || '')) > -1 ? snapshot.paletteChoice : '';
		DB.flyer = null;
		restored = true;
	}
	if (!restored) { _designUndoRestoreInProgress = false; return false; }
	_pendingImage = null;
	_elementSelection = null;
	_multiSelectionFreeIds = [];
	_captionEditing = false;
	resetChatPlaceholder();
	_lastCommittedDesignSnapshotKey = designUndoSnapshotKey(captureDesignUndoSnapshot());
	renderAll();
	persist();
	_designUndoRestoreInProgress = false;
	updateUndoRedoButtons();
	return true;
}
function undoDesignChange() {
	if (!canEditNow() || _aiBusy || _agentRunActive || !_designUndoStack.length) return false;
	var currentSnapshot = captureDesignUndoSnapshot();
	var previousSnapshot = _designUndoStack.pop();
	_designRedoStack.push(currentSnapshot);
	if (_designRedoStack.length > DESIGN_UNDO_STEP_MAX) _designRedoStack.shift();
	if (!applyDesignUndoSnapshot(previousSnapshot)) {
		_designUndoStack.push(previousSnapshot);
		_designRedoStack.pop();
		updateUndoRedoButtons();
		return false;
	}
	return true;
}
function redoDesignChange() {
	if (!canEditNow() || _aiBusy || _agentRunActive || !_designRedoStack.length) return false;
	var currentSnapshot = captureDesignUndoSnapshot();
	var nextSnapshot = _designRedoStack.pop();
	_designUndoStack.push(currentSnapshot);
	if (_designUndoStack.length > DESIGN_UNDO_STEP_MAX) _designUndoStack.shift();
	if (!applyDesignUndoSnapshot(nextSnapshot)) {
		_designRedoStack.push(nextSnapshot);
		_designUndoStack.pop();
		updateUndoRedoButtons();
		return false;
	}
	return true;
}
function updateUndoRedoButtons() {
	var undoButton = el('btn-undo');
	var redoButton = el('btn-redo');
	var editable = canEditNow();
	if (undoButton) {
		var canUndo = editable && _designUndoStack.length > 0;
		undoButton.disabled = !canUndo;
		undoButton.setAttribute('aria-disabled', canUndo ? 'false' : 'true');
		undoButton.title = canUndo ? 'Previous design version (Ctrl+Z) - ' + _designUndoStack.length + ' step' + (_designUndoStack.length === 1 ? '' : 's') + ' back' : 'No previous design version (Ctrl+Z)';
	}
	if (redoButton) {
		var canRedo = editable && _designRedoStack.length > 0;
		redoButton.disabled = !canRedo;
		redoButton.setAttribute('aria-disabled', canRedo ? 'false' : 'true');
		redoButton.title = canRedo ? 'Next design version (Ctrl+Y) - ' + _designRedoStack.length + ' step' + (_designRedoStack.length === 1 ? '' : 's') + ' forward' : 'No next design version (Ctrl+Y)';
	}
}
function isEditableUndoRedoShortcutTarget(target) {
	if (!target || target.nodeType !== 1) return false;
	var tagName = String(target.tagName || '').toLowerCase();
	if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') return true;
	if (target.isContentEditable) return true;
	if (target.closest && target.closest('[contenteditable="true"], [contenteditable=""]')) return true;
	return false;
}
function handleUndoRedoKeyboardShortcut(event) {
	if (!event || (!event.ctrlKey && !event.metaKey) || event.altKey) return false;
	var key = String(event.key || '').toLowerCase();
	var wantsUndo = key === 'z' && !event.shiftKey;
	var wantsRedo = key === 'y' || (key === 'z' && event.shiftKey);
	if (!wantsUndo && !wantsRedo) return false;
	if (isEditableUndoRedoShortcutTarget(event.target)) return false;
	if (_aiBusy || _webPageImportBusy) return false;
	var overlay = el('fl-modal-overlay');
	if (overlay && overlay.style.display && overlay.style.display !== 'none') return false;
	event.preventDefault();
	if (wantsUndo) undoDesignChange();
	else redoDesignChange();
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
	var previousKey = [alt.format, alt.flyerFormat, alt.paletteChoice, JSON.stringify(alt.flyer)].join('|');
	var nextKey = [state.format, state.flyerFormat, state.paletteChoice, JSON.stringify(state.flyer)].join('|');
	if (previousKey === nextKey) return;
	alt.format = state.format;
	alt.flyerFormat = state.flyerFormat;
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
	lines.push('Create a new ALTERNATIVE flyer design saved beside the current design. It must look visibly different from the CURRENT FLYER (different composition, layout, hierarchy, typography feel and/or palette) while still fitting the same subject and target format.');
	lines.push('Alternative name: ' + (cleanText(alternative.name, 60) || 'Alternative'));
	if (dataMode === 'same') {
		lines.push('Data rule: SAME DATA. Keep every content field and sentence exactly identical to the CURRENT FLYER: headline, subheadline, kicker, badge, highlight, points, facts, offer, cta, links, contact, image, footer, caption and hashtags (keep any company logo image inside freeHtml with the same src and alt). Change ONLY the visual design.');
		if (alternative.instructions) lines.push('Design direction from the user: ' + cleanText(alternative.instructions, 500));
	} else {
		lines.push('Data rule: SMALL DATA CHANGES ALLOWED. Keep the same core subject, offer and contact details, but apply the data edits the user asked for; do not invent new facts.');
		if (alternative.instructions) lines.push('Content / design direction from the user: ' + cleanText(alternative.instructions, 500));
	}
	lines.push('If a REFERENCE DESIGN TEMPLATE is set, stay in its visual family while changing layout, composition or palette enough to make this a clearly distinct alternative.');
	lines.push('Return complete freeHtml and freeCss as a normal build response (action build). Do not return chat or clarify.');
	return lines.join('\n');
}

function versionActivePage(entry) {
	if (!entry || !Array.isArray(entry.pages) || !entry.pages.length) return null;
	for (var i = 0; i < entry.pages.length; i++) if (entry.pages[i].id === entry.activePageId && entry.pages[i].flyer) return entry.pages[i];
	for (var j = 0; j < entry.pages.length; j++) if (entry.pages[j].flyer) return entry.pages[j];
	for (var k = 0; k < entry.pages.length; k++) if (entry.pages[k].id === entry.activePageId) return entry.pages[k];
	return entry.pages[0] || null;
}
function versionMatchesCurrentDocument(entry) {
	if (!entry || !Array.isArray(entry.pages)) return false;
	try { return JSON.stringify(entry.pages) === JSON.stringify(DB.pages); } catch (e) { return false; }
}
function applyDocumentSnapshot(snapshot) {
	if (!snapshot || !Array.isArray(snapshot.pages)) return false;
	var fallbackFormat = snapshot.pages[0] && snapshot.pages[0].format ? snapshot.pages[0].format : defaultFormatId();
	var pages = normalizePages(snapshot.pages, fallbackFormat, false);
	if (!pages.length || !pages.some(function (page) { return !!page.flyer; })) return false;
	DB.pages = pages;
	DB.activePageId = pages.some(function (page) { return page.id === snapshot.activePageId; }) ? String(snapshot.activePageId) : pages[0].id;
	_pendingImage = null;
	_elementSelection = null;
	_multiSelectionFreeIds = [];
	_captionEditing = false;
	resetChatPlaceholder();
	resetDesignUndoHistory();
	return true;
}
function restoreSavedVersion(id) {
	if (!canEditNow()) { notify('Read-only mode - versions cannot be restored.', 'warning'); return; }
	var entry = findSavedVersion(id);
	if (!entry) return;
	recordAutoVersionIfChanged();
	syncActiveAlternative();
	if (!applyDocumentSnapshot(entry)) { notify('This saved version could not be loaded.', 'error'); return; }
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
	confirmDialog('Delete automatic version?', 'Delete "' + entry.name + '"? This cannot be undone.', 'Delete version', function () {
		DB.savedVersions = DB.savedVersions.filter(function (item) { return item.id !== id; });
		renderDesignCounts();
		persist(false, true);
		if (document.getElementById('fl-modal-overlay').style.display !== 'none' && document.querySelector('#fl-modal .fl-design-tab')) openDesignsModal('versions');
		notify('Version deleted.', 'info');
	});
}
function useSavedVersionAsAlternative(id) {
	if (!canEditNow()) { notify('Read-only mode - alternatives cannot be changed.', 'warning'); return; }
	var version = findSavedVersion(id);
	if (!version) return;
	var versionPage = versionActivePage(version);
	if (!versionPage || !versionPage.flyer) { notify('This version has no flyer page to open.', 'info'); return; }
	syncActiveAlternative();
	ensureCurrentDesignAsAlternative('Main design');
	var alt = normalizeAlternativeEntry({
		id: uid('alt'),
		name: version.name || 'From version',
		createdAt: nowIso(),
		updatedAt: nowIso(),
		source: 'version',
		format: versionPage.format,
		flyerFormat: versionPage.flyerFormat || versionPage.format,
		paletteChoice: versionPage.paletteChoice,
		flyer: cloneSharedValue(versionPage.flyer)
	}, versionPage.format, version.name);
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
function versionStoreUsageKb() {
	return Math.max(1, Math.round(serializedByteSize(DB.savedVersions || []) / 1024));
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
			paletteChoice: '',
			flyer: spec
		}, sourceState.format, altName);
		if (!newAlt) return;
		DB.alternatives.unshift(newAlt);
		if (DB.alternatives.length > ALTERNATIVE_MAX) DB.alternatives = DB.alternatives.slice(0, ALTERNATIVE_MAX);
		DB.activeAlternativeId = newAlt.id;
		applyDesignSnapshot(newAlt);
		recordAutoVersionIfChanged();
		appendAiMessage({
			text: result.summary || ('Created alternative "' + altName + '".'),
			kind: 'build',
			suggestions: (result.suggestions && result.suggestions.length) ? result.suggestions : ['Make this alternative bolder', 'Try another layout for this alternative'],
			meta: { palette: DB.flyer.palette }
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
	if (Array.isArray(entry.pages)) {
		var activeVersionPage = versionActivePage(entry);
		var activeFormat = formatById(activeVersionPage && activeVersionPage.format ? activeVersionPage.format : defaultFormatId());
		var activeFlyer = (activeVersionPage && activeVersionPage.flyer) || {};
		bits.push(activeFormat.name);
		bits.push(entry.pages.length + ' page' + (entry.pages.length === 1 ? '' : 's'));
		bits.push(paletteName(activeFlyer.palette));
	} else {
		var flyer = entry.flyer || {};
		bits.push(formatById(entry.format).name);
		bits.push('Free HTML/CSS');
		bits.push(paletteName(flyer.palette));
	}
	var when = formatWhen(entry.at || entry.updatedAt || entry.createdAt || '');
	if (when) bits.push(when);
	return bits.join(' · ');
}
function renderVersionRowHtml(entry, compact) {
	var activeVersionPage = versionActivePage(entry);
	var activeFlyer = activeVersionPage && activeVersionPage.flyer ? activeVersionPage.flyer : {};
	var isCurrent = versionMatchesCurrentDocument(entry);
	var html = '<div class="fl-history-item fl-version-item' + (isCurrent ? ' is-current' : '') + '">' +
		'<div class="fl-history-info">' +
		'<div class="fl-history-headline">' + esc(entry.name) + (isCurrent ? ' <span class="fl-history-badge">Current</span>' : '') + '</div>' +
		'<div class="fl-history-meta">' + esc(activeFlyer.headline || 'Flyer') + ' · ' + esc(designStateMetaText(entry)) + '</div>' +
		'</div>' +
		'<div class="fl-design-row-actions">' +
		(compact
			? '<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="version-as-alternative" data-version-id="' + escAttr(entry.id) + '">Use as alternative</button>'
			: (isCurrent ? '' : '<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="restore-version" data-version-id="' + escAttr(entry.id) + '">Restore</button>') +
				'<button type="button" class="fl-btn fl-btn-outline fl-btn-sm" data-modal-act="version-as-alternative" data-version-id="' + escAttr(entry.id) + '">Use as alternative</button>' +
				'<button type="button" class="fl-btn fl-btn-ghost fl-btn-sm" data-modal-act="delete-version" data-version-id="' + escAttr(entry.id) + '">Delete</button>') +
		'</div>' +
		'</div>';
	return html;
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
	var html = '';
	if (_designStatus) html += '<p class="fl-design-status" role="status">' + esc(_designStatus) + '</p>';
	html += '<div class="fl-design-card fl-design-create">' +
		'<div class="fl-design-card-title">Versions are managed automatically</div>' +
		'<p class="fl-modal-sub">Every design change saves an automatic version inside this document. Only the newest ' + AUTO_VERSION_MAX + ' versions are kept, older ones are pruned automatically. The store is also capped at about ' + Math.round(AUTO_VERSION_BYTES_MAX / 1024) + ' KB so the CMS record stays inside its 1 MB limit. Restore any version, or delete the versions you do not need.</p>' +
		'<p class="fl-design-hint">Stored now: <strong>' + DB.savedVersions.length + '</strong> automatic version' + (DB.savedVersions.length === 1 ? '' : 's') + ' (~' + versionStoreUsageKb() + ' KB)</p>' +
		'</div>';
	html += '<div class="fl-design-section-title">Automatic versions <span class="fl-count">' + DB.savedVersions.length + '</span></div>';
	if (!DB.savedVersions.length) {
		html += '<p class="fl-confirm-text">No versions yet. Design or edit a flyer and a version will be saved automatically.</p>';
	} else {
		html += '<div class="fl-history-list">' + DB.savedVersions.map(function (entry) { return renderVersionRowHtml(entry, false); }).join('') + '</div>';
	}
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
	if (act === 'restore-version') { restoreSavedVersion(target.getAttribute('data-version-id')); return; }
	if (act === 'delete-version') { deleteSavedVersion(target.getAttribute('data-version-id')); return; }
	if (act === 'version-as-alternative') { useSavedVersionAsAlternative(target.getAttribute('data-version-id')); return; }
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
	if (_sharedPhotoDeleteBusy) html += '<div class="fl-folder-note">Removing photo...</div>';
	var uploadAllowed = String(readParamSafe('allowUpload', '')) === 'yes' && typeof tool.requestUpload === 'function';
	var canUpload = canEditNow() && uploadAllowed;
	var canManagePhotos = canEditNow() && !_sharedPhotoDeleteBusy && !(sharedScopeActive() && _sharedScope.loading);
	var scopeName = shareScopeParam();
	var photosHelp = sharedScopeActive()
		? 'Photos are stored in CMS storage and shared by the CMS with every object in the same <strong>' + esc(scopeName) + '</strong>. Click one to use it in your next message; use the trash button to remove an irrelevant photo from this list.'
		: 'Photos uploaded here stay in this record only. Click one to use it in your next message; use the trash button to remove an irrelevant photo from this record. Enable CMS shared data to share them with the whole folder or application.';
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
	var trashIcon = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4h6v3M18 7l-1 13H7L6 7M10 11v6M14 11v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
	html += '<div class="fl-photo-grid">' + images.map(function (image) {
		var metaParts = [];
		var when = formatWhen(image.at);
		if (when) metaParts.push(when);
		if (image.by) metaParts.push(image.by);
		var confirmingDelete = _sharedPhotoDeleteId && _sharedPhotoDeleteId === image.id;
		var tileHtml = '<div class="fl-photo-cell' + (confirmingDelete ? ' is-confirming' : '') + '">' +
			'<button type="button" class="fl-photo-item" data-modal-act="folder-pick-photo" data-image-id="' + escAttr(image.id) + '"' + (canEditNow() ? '' : ' disabled') + ' title="Use ' + escAttr(image.name) + ' on the next flyer">' +
				'<span class="fl-photo-thumb-wrap"><img class="fl-photo-thumb" src="' + escAttr(image.url) + '" alt="' + escAttr(image.name) + '" loading="lazy"></span>' +
				'<span class="fl-photo-name">' + esc(image.name) + '</span>' +
				(metaParts.length ? '<span class="fl-photo-meta">' + esc(metaParts.join(' · ')) + '</span>' : '') +
			'</button>';
		if (canEditNow()) {
			tileHtml += '<button type="button" class="fl-photo-delete" data-modal-act="folder-delete-photo" data-image-id="' + escAttr(image.id) + '" title="Remove this photo from ' + (sharedScopeActive() ? 'shared photos' : 'photos') + '" aria-label="Remove ' + escAttr(image.name) + ' from ' + (sharedScopeActive() ? 'shared photos' : 'photos') + '"' + (canManagePhotos ? '' : ' disabled') + '>' + trashIcon + '</button>';
		}
		if (confirmingDelete) {
			tileHtml += '<div class="fl-photo-delete-confirm" role="group" aria-label="Confirm remove photo">' +
				'<span class="fl-photo-delete-question">Remove photo?</span>' +
				'<span class="fl-photo-delete-note">Existing flyers stay unchanged.</span>' +
				'<button type="button" class="fl-photo-delete-yes" data-modal-act="folder-delete-photo-confirm" data-image-id="' + escAttr(image.id) + '"' + (canManagePhotos ? '' : ' disabled') + '>Remove</button>' +
				'<button type="button" class="fl-photo-delete-no" data-modal-act="folder-delete-photo-cancel">Cancel</button>' +
			'</div>';
		}
		tileHtml += '</div>';
		return tileHtml;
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
		'<p class="fl-folder-setup-note">Picked images are copied to CMS storage with <code>tool.requestUploadBinary</code> when enabled, so the flyer keeps a stable CMS URL. Pasting an image URL works without the library: PDF and PNG exports fetch that URL through the CMS file relay, so its host must be in Allowed File Fetch Hosts (or enable Auto-mirror CORS-blocked files).</p></div>';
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
function elementSelectionKey(selection) {
	if (!selection) return '';
	if (selection.kind === 'free') return 'free:' + (selection.freeElementId || '');
	return String(selection.targetId || '');
}
function freeElementOwnText(node) {
	var parts = [];
	var childNodes = node && node.childNodes ? node.childNodes : [];
	for (var i = 0; i < childNodes.length; i++) {
		if (childNodes[i].nodeType !== 3) continue;
		var ownText = cleanText(childNodes[i].nodeValue || '', 70);
		if (ownText) parts.push(ownText);
	}
	return parts.join(' ');
}
function freeElementClasses(node) {
	return String(node.getAttribute('class') || '').trim().split(/\s+/).filter(function (className) {
		return /^[A-Za-z0-9_-]+$/.test(className);
	});
}
function logoElementListEntry(spec) {
	var settings = flyerLogoSettings(spec);
	if (!settings) return null;
	return {
		kind: 'logo', id: 'logo', rowKey: 'logo', depth: 0,
		tag: 'img', name: 'img.fl-logo', excerpt: settings.alt || 'Company logo',
		backgroundLike: false, placement: settings.placement,
		typeKey: 'tag:img', typeLabel: 'img',
		groupKeys: ['class:fl-logo']
	};
}
function freeElementListEntries() {
	var entries = [];
	if (!DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return entries;
	var cleanHtml = sanitizeFreeHtml(DB.flyer.freeDesign.html);
	if (!cleanHtml) return entries;
	var detachedRoot = document.createElement('div');
	detachedRoot.innerHTML = cleanHtml;
	function walk(parent, depth, ancestorGroups) {
		var children = parent && parent.children ? parent.children : [];
		for (var i = 0; i < children.length; i++) {
			var child = children[i];
			var elementId = freeElementIdOf(child);
			var classes = freeElementClasses(child);
			if (elementId) {
				var tag = String(child.tagName || 'div').toLowerCase();
				var groupKeys = ancestorGroups.slice();
				if (classes.length) {
					var selfGroupKey = 'class:' + classes[0];
					if (groupKeys.indexOf(selfGroupKey) === -1) groupKeys.push(selfGroupKey);
				}
				if (!groupKeys.length) groupKeys.push('__ungrouped__');
				var ownText = freeElementOwnText(child);
				var alt = cleanText(child.getAttribute('alt') || '', 70);
				var title = cleanText(child.getAttribute('title') || '', 70);
				var childCount = child.children ? child.children.length : 0;
				var isImageAreaEntry = tag === 'img' && child.hasAttribute && child.hasAttribute('data-fl-image-area') && !child.getAttribute('src');
				var excerpt = isImageAreaEntry ? (alt || title || 'Image area') : (ownText || alt || title || (childCount ? childCount + ' child element' + (childCount === 1 ? '' : 's') : 'Empty layer'));
				var childClassText = classes.join(' ');
				entries.push({
					kind: 'free', id: elementId, rowKey: 'free:' + elementId, depth: depth,
					tag: tag, name: tag + classes.slice(0, 2).map(function (className) { return '.' + className; }).join(''),
					excerpt: excerpt,
					backgroundLike: /(^|[-_ .])(bg|background|backdrop|overlay|layer|decor|shape|blob|glow|veil|scrim|noise|pattern|grain|shadow)([-_ .]|$)/i.test(childClassText + ' ' + title),
					typeKey: 'tag:' + tag, typeLabel: tag,
					groupKeys: groupKeys
				});
			}
			var nextGroups = ancestorGroups.slice();
			if (classes.length) {
				var childGroupKey = 'class:' + classes[0];
				if (nextGroups.indexOf(childGroupKey) === -1) nextGroups.push(childGroupKey);
			}
			walk(child, depth + 1, nextGroups);
		}
	}
	walk(detachedRoot, 0, []);
	return entries;
}
function elementGroupFilterLabel(groupKey) {
	if (groupKey === '__ungrouped__') return 'Ungrouped';
	if (groupKey.indexOf('class:') === 0) return '.' + groupKey.slice(6);
	return groupKey;
}
function elementListRowHtml(entry, selectedKey, hidden, editable) {
	var selected = selectedKey && typeof selectedKey === 'object' ? !!selectedKey[entry.rowKey] : selectedKey === entry.rowKey;
	var eyeLabel = hidden ? 'Show' : 'Hide';
	var eyeTitle = hidden ? 'Show this hidden element again in the preview and exports' : 'Hide this element without deleting it (keeps it in the list)';
	var groupSummary = (entry.groupKeys || []).map(elementGroupFilterLabel).join(' / ');
	return '<div class="fl-element-row-wrap' + (selected ? ' is-selected' : '') + (hidden ? ' is-hidden' : '') + '" data-element-row-key="' + escAttr(entry.rowKey) + '">' +
		'<button type="button" class="fl-element-row' + (selected ? ' is-selected' : '') + (entry.backgroundLike ? ' is-background-layer' : '') + '" data-element-list-key="' + escAttr(entry.rowKey) + '" data-element-list-kind="' + escAttr(entry.kind) + '" data-element-list-id="' + escAttr(entry.id) + '" data-element-type="' + escAttr(entry.typeKey) + '" data-element-groups="' + escAttr((entry.groupKeys || []).join('|')) + '" role="option" aria-selected="' + (selected ? 'true' : 'false') + '" style="--el-depth:' + Math.min(entry.depth || 0, 8) + '" title="' + escAttr('Select ' + entry.name + (groupSummary ? ' · ' + groupSummary : '') + (hidden ? ' · hidden' : '')) + '"' + (editable ? '' : ' disabled') + '>' +
			'<span class="fl-element-row-main">' +
				'<span class="fl-element-row-line"><span class="fl-element-row-tag">' + esc(entry.tag) + '</span>' + (entry.backgroundLike ? '<span class="fl-element-row-bg">BG</span>' : '') + '<span class="fl-element-row-name">' + esc(cleanText(entry.name, 44)) + '</span>' + (hidden ? '<span class="fl-element-row-hidden">Hidden</span>' : '') + '</span>' +
				'<span class="fl-element-row-excerpt">' + esc(truncate(entry.excerpt || '', 72)) + '</span>' +
			'</span>' +
			'</button>' +
		'<button type="button" class="fl-element-eye' + (hidden ? ' is-show' : '') + '" data-element-eye-kind="' + escAttr(entry.kind) + '" data-element-eye-id="' + escAttr(entry.id) + '" title="' + escAttr(eyeTitle) + '" aria-label="' + escAttr(eyeLabel + ' ' + entry.name) + '"' + (editable ? '' : ' disabled') + '>' + esc(eyeLabel) + '</button>' +
	'</div>';
}
function buildElementFilterOptions(entries) {
	var typesByKey = {}, typeOrder = [];
	var groupsByKey = {}, groupOrder = [];
	(entries || []).forEach(function (entry) {
		if (!typesByKey[entry.typeKey]) {
			typesByKey[entry.typeKey] = { key: entry.typeKey, label: entry.typeLabel, count: 0 };
			typeOrder.push(entry.typeKey);
		}
		typesByKey[entry.typeKey].count += 1;
		var seenGroups = {};
		(entry.groupKeys || []).forEach(function (groupKey) {
			if (!groupKey || seenGroups[groupKey]) return;
			seenGroups[groupKey] = true;
			if (!groupsByKey[groupKey]) {
				groupsByKey[groupKey] = { key: groupKey, label: elementGroupFilterLabel(groupKey), count: 0 };
				groupOrder.push(groupKey);
			}
			groupsByKey[groupKey].count += 1;
		});
	});
	var types = typeOrder.map(function (key) { return typesByKey[key]; }).sort(function (a, b) { return a.label.localeCompare(b.label); });
	var groups = groupOrder.map(function (key) { return groupsByKey[key]; }).sort(function (a, b) { return a.label.localeCompare(b.label); });
	return { types: types, groups: groups };
}
function elementsPanelHtml() {
	var editable = canEditNow();
	var selectedKey = elementSelectionKey(_elementSelection);
	var selectedKeyMap = {};
	if (selectedKey) selectedKeyMap[selectedKey] = true;
	if (_multiSelectionFreeIds.length > 1) _multiSelectionFreeIds.forEach(function (selectedId) { selectedKeyMap['free:' + selectedId] = true; });
	var hasFlyer = !!DB.flyer;
	var entries = [];
	var note = '';
	if (hasFlyer) {
		if (DB.flyer.freeDesign && DB.flyer.freeDesign.html) {
			entries = freeElementListEntries();
			note = 'HTML layers, background to foreground · click to highlight · Shift+click selects several to move together';
		}
	}
	var logoEntry = hasFlyer ? logoElementListEntry(DB.flyer) : null;
	if (logoEntry) {
		if (logoEntry.placement === 'header') entries.unshift(logoEntry);
		else entries.push(logoEntry);
		if (DB.flyer.freeDesign && DB.flyer.freeDesign.html) note = 'HTML layers + logo image · click to highlight · Shift+click selects several to move together';
	}
	var filterOptions = buildElementFilterOptions(entries);
	var typeFilter = _elementListTypeFilter;
	if (typeFilter !== 'all' && !filterOptions.types.some(function (option) { return option.key === typeFilter; })) typeFilter = 'all';
	var groupFilter = _elementListGroupFilter;
	if (groupFilter !== 'all' && !filterOptions.groups.some(function (option) { return option.key === groupFilter; })) groupFilter = 'all';
	_elementListTypeFilter = typeFilter;
	_elementListGroupFilter = groupFilter;
	var filtersActive = typeFilter !== 'all' || groupFilter !== 'all';
	var hiddenTargets = hasFlyer ? hiddenTargetIdList(DB.flyer) : [];
	var hiddenFreeIds = hasFlyer ? hiddenFreeElementIdList(DB.flyer) : [];
	var visibleEntries = entries.filter(function (entry) {
		if (typeFilter !== 'all' && entry.typeKey !== typeFilter) return false;
		if (groupFilter !== 'all' && entry.groupKeys.indexOf(groupFilter) === -1) return false;
		return true;
	});
	function filterSelectHtml(options, allLabel, selectedValue) {
		var html = '<option value="all"' + (selectedValue === 'all' ? ' selected' : '') + '>' + esc(allLabel + ' (' + entries.length + ')') + '</option>';
		options.forEach(function (option) {
			html += '<option value="' + escAttr(option.key) + '"' + (selectedValue === option.key ? ' selected' : '') + '>' + esc(truncate(option.label, 22) + ' (' + option.count + ')') + '</option>';
		});
		return html;
	}
	var shownCount = filtersActive ? (visibleEntries.length + '/' + entries.length) : String(entries.length);
	var html = '<div class="fl-elements-panel">';
	var addImageAreaHtml = (editable && hasFlyer && DB.flyer.freeDesign && DB.flyer.freeDesign.html) ? '<button type="button" class="fl-elements-add-image" data-side-act="add-image-area" title="Add an empty image area to the design">+ Image area</button>' : '';
	html += '<div class="fl-elements-head"><div class="fl-elements-head-text"><div class="fl-elements-title">Elements <span class="fl-elements-badge" id="fl-elements-list-count" data-total-count="' + entries.length + '">' + shownCount + '</span></div><div class="fl-elements-hint">' + esc(hasFlyer ? note : 'Design a flyer to list its elements here.') + '</div></div>' + addImageAreaHtml + '</div>';
	if (hasFlyer && entries.length) {
		html += '<div class="fl-elements-filters">' +
			'<label class="fl-elements-filter"><span>Type</span><select id="fl-element-type-filter" aria-label="Filter elements by type"' + (editable ? '' : ' disabled') + '>' + filterSelectHtml(filterOptions.types, 'All types', typeFilter) + '</select></label>' +
			'<label class="fl-elements-filter"><span>Group</span><select id="fl-element-group-filter" aria-label="Filter elements by group"' + (editable ? '' : ' disabled') + '>' + filterSelectHtml(filterOptions.groups, 'All groups', groupFilter) + '</select></label>' +
			'<button type="button" class="fl-elements-clear" data-side-act="clear-element-filters" title="Clear type and group filters"' + (filtersActive && editable ? '' : ' disabled') + '>Clear</button>' +
		'</div>';
	}
	html += '<div class="fl-element-bar" id="fl-element-bar" role="region" aria-label="Selected flyer element actions" hidden></div>';
	if (hasFlyer && visibleEntries.length) {
		html += '<div class="fl-elements-list" id="fl-elements-list" role="listbox" aria-label="Elements in this design">' + visibleEntries.map(function (entry) {
			var hidden = entry.kind === 'free' ? hiddenFreeIds.indexOf(entry.id) > -1 : hiddenTargets.indexOf(entry.id) > -1;
			return elementListRowHtml(entry, selectedKeyMap, hidden, editable);
		}).join('') + '</div>';
	} else if (hasFlyer && entries.length) {
		html += '<div class="fl-folder-empty fl-elements-empty">No elements match the current filters.</div>';
	} else if (hasFlyer) {
		html += '<div class="fl-folder-empty">This flyer has no selectable elements yet.</div>';
	}
	html += '</div>';
	return html;
}
function syncElementListSelection(info, revealInList) {
	var list = el('fl-elements-list');
	if (!list) return;
	var selectedKeys = {};
	var selectedKey = elementSelectionKey(info);
	if (selectedKey) selectedKeys[selectedKey] = true;
	if (_multiSelectionFreeIds.length > 1) _multiSelectionFreeIds.forEach(function (selectedId) { selectedKeys['free:' + selectedId] = true; });
	var rows = list.querySelectorAll('.fl-element-row');
	var selectedRow = null;
	for (var i = 0; i < rows.length; i++) {
		var row = rows[i];
		var isSelected = !!selectedKeys[row.getAttribute('data-element-list-key')];
		row.classList.toggle('is-selected', isSelected);
		row.setAttribute('aria-selected', isSelected ? 'true' : 'false');
		var rowWrap = row.parentElement && row.parentElement.classList && row.parentElement.classList.contains('fl-element-row-wrap') ? row.parentElement : null;
		if (rowWrap) rowWrap.classList.toggle('is-selected', isSelected);
		if (isSelected) selectedRow = row;
	}
	if (revealInList && selectedRow && list.clientHeight) {
		var rowRect = selectedRow.getBoundingClientRect();
		var listRect = list.getBoundingClientRect();
		if (rowRect.top < listRect.top) list.scrollTop -= (listRect.top - rowRect.top);
		else if (rowRect.bottom > listRect.bottom) list.scrollTop += (rowRect.bottom - listRect.bottom);
	}
}
function clearElementListFilters() {
	_elementListTypeFilter = 'all';
	_elementListGroupFilter = 'all';
	renderPreviewSide();
}
function renderPreviewSide() {
	var elementsTab = el('fl-side-tab-elements');
	var designTab = el('fl-side-tab-design');
	var elementsPanel = el('fl-side-elements');
	var designPanel = el('fl-side-design');
	var checksTab = el('fl-side-tab-checks');
	var imagesTab = el('fl-side-tab-images');
	var checksPanel = el('fl-side-checks');
	var imagesPanel = el('fl-side-images');
	if (!checksTab || !imagesTab || !checksPanel || !imagesPanel) return;
	var activeTab = _previewSideTab === 'images' ? 'images' : 'checks';
	var majorTab = _previewSideMajorTab === 'elements' ? 'elements' : 'design';
	_previewSideMajorTab = majorTab;
	if (elementsTab) {
		elementsTab.classList.toggle('active', majorTab === 'elements');
		elementsTab.setAttribute('aria-selected', majorTab === 'elements' ? 'true' : 'false');
	}
	if (designTab) {
		designTab.classList.toggle('active', majorTab === 'design');
		designTab.setAttribute('aria-selected', majorTab === 'design' ? 'true' : 'false');
	}
	if (elementsPanel) {
		var previousList = el('fl-elements-list');
		var previousListScroll = previousList ? previousList.scrollTop : 0;
		var previewSideScroller = elementsPanel.closest ? elementsPanel.closest('.fl-preview-side') : null;
		var previousSideScroll = previewSideScroller ? previewSideScroller.scrollTop : 0;
		elementsPanel.hidden = majorTab !== 'elements';
		elementsPanel.innerHTML = elementsPanelHtml();
		var newList = el('fl-elements-list');
		if (newList) newList.scrollTop = previousListScroll;
		if (previewSideScroller) previewSideScroller.scrollTop = previousSideScroll;
		var countNode = el('fl-elements-count');
		var listCountNode = el('fl-elements-list-count');
		if (countNode) countNode.textContent = listCountNode ? (listCountNode.getAttribute('data-total-count') || listCountNode.textContent) : '0';
	}
	if (designPanel) designPanel.hidden = majorTab !== 'design';
	checksTab.classList.toggle('active', activeTab === 'checks');
	checksTab.setAttribute('aria-selected', activeTab === 'checks' ? 'true' : 'false');
	imagesTab.classList.toggle('active', activeTab === 'images');
	imagesTab.setAttribute('aria-selected', activeTab === 'images' ? 'true' : 'false');
	checksPanel.hidden = activeTab !== 'checks';
	imagesPanel.hidden = activeTab !== 'images';
	imagesPanel.innerHTML = imageSearchPanelHtml();
	renderElementBar();
}
function selectPreviewSideMajorTab(tab) {
	_previewSideMajorTab = tab === 'elements' ? 'elements' : 'design';
	renderPreviewSide();
}
function selectPreviewSideTab(tab) {
	_previewSideMajorTab = 'design';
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
	if (element.getAttribute && element.getAttribute('data-fl-image-area') === 'true') {
		var areaLabel = cleanText(element.getAttribute('aria-label') || element.getAttribute('alt') || '', 60);
		return areaLabel && areaLabel.toLowerCase() !== 'image area' ? 'IMAGE AREA · "' + truncate(areaLabel, 30) + '"' : 'IMAGE AREA';
	}
	var excerpt = freeElementExcerpt(element);
	return excerpt ? tag.toUpperCase() + ' · "' + truncate(excerpt, 34) + '"' : tag.toUpperCase();
}
function freeElementIdOf(node) {
	if (!node || !node.getAttribute) return '';
	var elementId = String(node.getAttribute('data-fl-element-id') || '').trim();
	return /^fl-el-\d+$/.test(elementId) ? elementId : '';
}
function freeRootForStage() {
	var stage = el('fl-stage');
	return stage ? stage.querySelector('.fl-free-root') : null;
}
function freeElementNodeById(root, elementId) {
	if (!root || !/^fl-el-\d+$/.test(String(elementId || ''))) return null;
	return root.querySelector('[data-fl-element-id="' + elementId + '"]');
}
function selectedFreeElementIds() {
	if (!DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return [];
	var presentIds = freeElementIdsFromHtml(DB.flyer.freeDesign.html);
	var ids = [];
	if (_multiSelectionFreeIds.length > 1) {
		_multiSelectionFreeIds.forEach(function (elementId) {
			if (presentIds[elementId] && ids.indexOf(elementId) === -1) ids.push(elementId);
		});
	} else {
		var currentInfo = freeSelectionInfo();
		if (currentInfo && currentInfo.freeElementId && presentIds[currentInfo.freeElementId]) ids.push(currentInfo.freeElementId);
	}
	return ids;
}
function freeSelectionInfoFromNode(node, root) {
	if (!node || !root) return null;
	var indices = freeElementIndices(node, root);
	if (!indices) return null;
	var freeElementId = freeElementIdOf(node);
	var freeSelector = freeElementSelector(node, root);
	var freeOverride = normalizeFreeElementOverride(DB.flyer && DB.flyer.freeOverrides && freeElementId ? DB.flyer.freeOverrides[freeElementId] : null);
	var linkUrl = freeOverride && freeOverride.url ? freeOverride.url : '';
	if (String(node.tagName || '').toLowerCase() === 'a') linkUrl = String(node.getAttribute('href') || '').trim();
	var nodeTag = String(node.tagName || 'div').toLowerCase();
	var isImageArea = !!(node.getAttribute && node.getAttribute('data-fl-image-area') === 'true');
	var isImageElement = nodeTag === 'img' || isImageArea;
	var imageUrl = nodeTag === 'img' ? String(node.getAttribute('src') || '').trim() : '';
	return {
		kind: 'free', node: node, freeIndices: indices, freeSelector: freeSelector, freeElementId: freeElementId,
		freeTag: nodeTag, freeExcerpt: freeElementExcerpt(node), isImageElement: isImageElement, imageUrl: imageUrl,
		freeOverride: freeOverride, override: freeOverride, hidden: isFreeElementHidden(DB.flyer, freeElementId), label: freeElementLabel(node), linkUrl: linkUrl
	};
}
function freeSelectionInfoById(elementId) {
	if (!DB.flyer || !/^fl-el-\d+$/.test(String(elementId || ''))) return null;
	var root = freeRootForStage();
	var node = freeElementNodeById(root, elementId);
	return node ? freeSelectionInfoFromNode(node, root) : null;
}
function selectedFreeElementInfos() {
	var infos = [];
	selectedFreeElementIds().forEach(function (elementId) {
		var info = freeSelectionInfoById(elementId);
		if (info) infos.push(info);
	});
	return infos;
}
function pruneMultiSelectionState() {
	if (_multiSelectionFreeIds.length < 2) { _multiSelectionFreeIds = []; return; }
	var presentIds = (DB.flyer && DB.flyer.freeDesign && DB.flyer.freeDesign.html) ? freeElementIdsFromHtml(DB.flyer.freeDesign.html) : {};
	var kept = [];
	_multiSelectionFreeIds.forEach(function (elementId) {
		if (presentIds[elementId] && kept.indexOf(elementId) === -1) kept.push(elementId);
	});
	_multiSelectionFreeIds = kept.length > 1 ? kept : [];
	if (_multiSelectionFreeIds.length > 1) {
		var primaryId = _elementSelection && _elementSelection.kind === 'free' ? _elementSelection.freeElementId : '';
		if (_multiSelectionFreeIds.indexOf(primaryId) === -1) {
			var root = freeRootForStage();
			var fallbackId = _multiSelectionFreeIds[_multiSelectionFreeIds.length - 1];
			var fallbackNode = freeElementNodeById(root, fallbackId);
			if (fallbackNode) {
				var fallbackIndices = freeElementIndices(fallbackNode, root);
				if (fallbackIndices) _elementSelection = { kind: 'free', freeIndices: fallbackIndices, freeSelector: freeElementSelector(fallbackNode, root), freeElementId: fallbackId };
			}
		}
	}
}
function toggleFreeElementSelection(elementId) {
	if (!canEditNow() || !DB.flyer || !/^fl-el-\d+$/.test(String(elementId || ''))) return;
	var root = freeRootForStage();
	var node = freeElementNodeById(root, elementId);
	if (!node) return;
	var currentIds = selectedFreeElementIds();
	var existingIndex = currentIds.indexOf(elementId);
	if (existingIndex > -1) currentIds.splice(existingIndex, 1);
	else currentIds.push(elementId);
	if (!currentIds.length) { clearElementSelection(); return; }
	if (currentIds.length === 1) { selectFreeElement(freeElementNodeById(root, currentIds[0]) || node, root); return; }
	_multiSelectionFreeIds = currentIds.slice();
	var primaryId = currentIds[currentIds.length - 1];
	var primaryNode = freeElementNodeById(root, primaryId) || node;
	var primaryIndices = freeElementIndices(primaryNode, root);
	if (primaryIndices) _elementSelection = { kind: 'free', freeIndices: primaryIndices, freeSelector: freeElementSelector(primaryNode, root), freeElementId: primaryId };
	_revealElementListSelection = true;
	_previewSideMajorTab = 'elements';
	renderPreviewSide();
}
function freeElementDragItemForId(elementId, root) {
	var node = freeElementNodeById(root, elementId);
	if (!node) return null;
	var baseOverride = normalizeFreeElementOverride(DB.flyer.freeOverrides && DB.flyer.freeOverrides[elementId]) || {};
	var computedDisplay = '';
	try { computedDisplay = String(getComputedStyle(node).display || '').toLowerCase(); } catch (e) {}
	return {
		elementId: elementId, node: node, baseOverride: baseOverride,
		baseXU: Number(baseOverride.offsetXU) || 0, baseYU: Number(baseOverride.offsetYU) || 0,
		inlineDisplay: computedDisplay === 'inline'
	};
}
function clampedGroupMoveDelta(items, deltaXU, deltaYU) {
	var minDeltaX = -Infinity, maxDeltaX = Infinity, minDeltaY = -Infinity, maxDeltaY = Infinity;
	items.forEach(function (item) {
		minDeltaX = Math.max(minDeltaX, -80 - item.baseXU);
		maxDeltaX = Math.min(maxDeltaX, 80 - item.baseXU);
		minDeltaY = Math.max(minDeltaY, -80 - item.baseYU);
		maxDeltaY = Math.min(maxDeltaY, 80 - item.baseYU);
	});
	return {
		deltaXU: Math.max(minDeltaX, Math.min(maxDeltaX, deltaXU)),
		deltaYU: Math.max(minDeltaY, Math.min(maxDeltaY, deltaYU))
	};
}
function applyLiveGroupPosition(items, deltaXU, deltaYU) {
	items.forEach(function (item) {
		if (!item.node) return;
		if (item.inlineDisplay || (item.baseOverride && item.baseOverride.inlineBlock)) {
			try { item.node.style.setProperty('display', 'inline-block', 'important'); } catch (e) {}
		}
		try {
			item.node.style.setProperty('translate', 'calc(var(--u) * ' + (item.baseXU + deltaXU) + ') calc(var(--u) * ' + (item.baseYU + deltaYU) + ')', 'important');
		} catch (e) {}
	});
}
function applyFreeOverridePatches(patchById) {
	if (!DB.flyer || !patchById) return;
	var overrides = normalizeFreeOverrides(DB.flyer.freeOverrides || {}, DB.flyer);
	Object.keys(patchById).forEach(function (elementId) {
		var current = Object.assign({}, overrides[elementId] || {});
		Object.keys(patchById[elementId] || {}).forEach(function (key) {
			var value = patchById[elementId][key];
			if (value === '' || value === null || value === undefined) delete current[key];
			else current[key] = value;
		});
		var cleaned = normalizeFreeElementOverride(current) || {};
		if (Object.keys(cleaned).length) overrides[elementId] = cleaned;
		else delete overrides[elementId];
	});
	var normalized = normalizeFreeOverrides(overrides, DB.flyer);
	if (Object.keys(normalized).length) DB.flyer.freeOverrides = normalized;
	else delete DB.flyer.freeOverrides;
}
function positionStageMultiPickBox(infos) {
	var box = el('fl-stage-pick-box');
	var wrap = el('fl-stage-wrap');
	if (!box || !wrap) return;
	if (!infos || !infos.length || _inlineTextEdit) { box.hidden = true; box.classList.remove('is-resizable'); return; }
	var wrapRect = wrap.getBoundingClientRect();
	var union = null;
	infos.forEach(function (info) {
		var node = info && info.node;
		if (!node || !wrap.contains(node)) return;
		var rect = node.getBoundingClientRect();
		if (!rect || !isFinite(rect.width) || !isFinite(rect.height) || (rect.width <= 0 && rect.height <= 0)) return;
		if (!union) union = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
		else {
			union.left = Math.min(union.left, rect.left);
			union.top = Math.min(union.top, rect.top);
			union.right = Math.max(union.right, rect.right);
			union.bottom = Math.max(union.bottom, rect.bottom);
		}
	});
	if (!union) { box.hidden = true; box.classList.remove('is-resizable'); return; }
	box.style.left = Math.round(union.left - wrapRect.left - (wrap.clientLeft || 0) + (wrap.scrollLeft || 0)) + 'px';
	box.style.top = Math.round(union.top - wrapRect.top - (wrap.clientTop || 0) + (wrap.scrollTop || 0)) + 'px';
	box.style.width = Math.max(4, Math.round(union.right - union.left)) + 'px';
	box.style.height = Math.max(4, Math.round(union.bottom - union.top)) + 'px';
	box.hidden = false;
	box.classList.remove('is-resizable');
}
function multiElementBarHtml(infos) {
	var count = infos.length;
	var html = '<div class="fl-el-bar-head">' +
		'<span class="fl-el-title"><strong>' + count + ' elements selected</strong><span class="fl-el-multi-badge">Group</span></span>' +
		'<button type="button" class="fl-el-close" data-el-act="close" aria-label="Clear multi-selection" title="Clear selection">✕</button></div>';
	html += '<div class="fl-el-multi-note">Drag any selected item to move them together. Shift+click adds or removes items in the design or Elements list.</div>';
	html += '<div class="fl-el-quick" role="group" aria-label="Grouped element actions">';
	[{ id: 'left', label: 'Move all selected left 1u', icon: 'nudgeLeft' }, { id: 'up', label: 'Move all selected up 1u', icon: 'nudgeUp' }, { id: 'down', label: 'Move all selected down 1u', icon: 'nudgeDown' }, { id: 'right', label: 'Move all selected right 1u', icon: 'nudgeRight' }].forEach(function (option) {
		html += '<button type="button" class="fl-el-icon-btn" data-el-act="nudge" data-el-nudge="' + option.id + '" title="' + escAttr(option.label) + '" aria-label="' + escAttr(option.label) + '">' + elementActionIcon(option.icon) + '</button>';
	});
	html += '<span class="fl-el-quick-sep" aria-hidden="true"></span>';
	html += '<button type="button" class="fl-el-icon-btn" data-el-act="duplicate" title="Duplicate selected elements (Ctrl+D)" aria-label="Duplicate selected elements">' + elementActionIcon('duplicate') + '</button>';
	html += '<button type="button" class="fl-el-icon-btn" data-el-act="reset-move" title="Reset position of selected elements" aria-label="Reset position of selected elements">' + elementActionIcon('reset') + '</button>';
	html += '</div>';
	return html;
}
function collectFreeElementNodesPreOrder(rootNode) {
	var nodes = [rootNode];
	if (rootNode && rootNode.querySelectorAll) Array.prototype.push.apply(nodes, Array.prototype.slice.call(rootNode.querySelectorAll('*')));
	return nodes;
}
function duplicateFreeElementNodes(elementIds) {
	var result = { newRootIds: [], newIdMap: {}, count: 0 };
	if (!DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return result;
	var detachedRoot = document.createElement('div');
	detachedRoot.innerHTML = sanitizeFreeHtml(DB.flyer.freeDesign.html);
	var sourceNodes = [];
	(Array.isArray(elementIds) ? elementIds : [elementIds]).forEach(function (elementId) {
		if (!/^fl-el-\d+$/.test(String(elementId || ''))) return;
		var node = detachedRoot.querySelector('[data-fl-element-id="' + elementId + '"]');
		if (!node || sourceNodes.indexOf(node) > -1) return;
		if (sourceNodes.some(function (existing) { return existing.contains(node); })) return;
		sourceNodes = sourceNodes.filter(function (existing) { return !node.contains(existing); });
		sourceNodes.push(node);
	});
	if (!sourceNodes.length) return result;
	var usedIds = freeElementIdsFromHtml(detachedRoot.innerHTML);
	var nextNumber = 1;
	Object.keys(usedIds).forEach(function (usedId) {
		var match = /^fl-el-(\d+)$/.exec(usedId);
		if (match) nextNumber = Math.max(nextNumber, parseInt(match[1], 10) + 1);
	});
	var stageRoot = freeRootForStage();
	var overrides = normalizeFreeOverrides(DB.flyer.freeOverrides || {}, DB.flyer);
	var newOverrides = {};
	sourceNodes.forEach(function (sourceNode) {
		var oldRootId = freeElementIdOf(sourceNode);
		var stageNode = stageRoot ? freeElementNodeById(stageRoot, oldRootId) : null;
		var computedPosition = '';
		try { computedPosition = stageNode && typeof getComputedStyle === 'function' ? String(getComputedStyle(stageNode).position || '').toLowerCase() : ''; } catch (e) {}
		var clone = sourceNode.cloneNode(true);
		var originalTree = collectFreeElementNodesPreOrder(sourceNode);
		var cloneTree = collectFreeElementNodesPreOrder(clone);
		var pairCount = Math.min(originalTree.length, cloneTree.length);
		var rootNewId = '';
		for (var i = 0; i < pairCount; i++) {
			var originalNode = originalTree[i];
			var cloneNode = cloneTree[i];
			var oldId = freeElementIdOf(originalNode);
			if (!/^fl-el-\d+$/.test(oldId)) { cloneNode.removeAttribute('data-fl-element-id'); continue; }
			var newId = 'fl-el-' + nextNumber++;
			cloneNode.setAttribute('data-fl-element-id', newId);
			if (oldId === oldRootId) { rootNewId = newId; result.newRootIds.push(newId); }
			result.newIdMap[oldId] = newId;
			if (overrides[oldId]) {
				var copiedOverride = Object.assign({}, overrides[oldId]);
				if (oldId === oldRootId) {
					var shouldOffset = computedPosition === 'absolute' || computedPosition === 'fixed' || !!(copiedOverride.offsetXU || copiedOverride.offsetYU);
					if (shouldOffset) {
						copiedOverride.offsetXU = clampFreeOffsetU((Number(copiedOverride.offsetXU) || 0) + 2);
						copiedOverride.offsetYU = clampFreeOffsetU((Number(copiedOverride.offsetYU) || 0) + 2);
					}
				}
				newOverrides[newId] = copiedOverride;
			}
		}
		if (rootNewId && sourceNode.parentNode) sourceNode.parentNode.insertBefore(clone, sourceNode.nextSibling);
	});
	var nextHtml = sanitizeFreeHtml(detachedRoot.innerHTML);
	if (!nextHtml) return { newRootIds: [], newIdMap: {}, count: 0 };
	DB.flyer.freeDesign.html = nextHtml;
	Object.keys(newOverrides).forEach(function (elementId) { overrides[elementId] = newOverrides[elementId]; });
	var normalizedOverrides = normalizeFreeOverrides(overrides, DB.flyer);
	if (Object.keys(normalizedOverrides).length) DB.flyer.freeOverrides = normalizedOverrides;
	else delete DB.flyer.freeOverrides;
	delete DB.flyer.staticLayout;
	result.count = result.newRootIds.length;
	return result;
}
function duplicateSelectedElements() {
	if (!canEditNow()) { notify('Read-only mode - elements cannot be duplicated.', 'warning'); return false; }
	if (!DB.flyer || _aiBusy || _agentRunActive) return false;
	var elementIds = selectedFreeElementIds();
	if (!elementIds.length) { notify('Select an element to duplicate.', 'info'); return false; }
	var result = duplicateFreeElementNodes(elementIds);
	if (!result.newRootIds.length) { notify('This element could not be duplicated.', 'warning'); return false; }
	renderAll();
	if (result.newRootIds.length === 1) {
		selectElementFromList('free', result.newRootIds[0]);
	} else {
		_multiSelectionFreeIds = result.newRootIds.slice();
		var root = freeRootForStage();
		var lastId = result.newRootIds[result.newRootIds.length - 1];
		var lastNode = freeElementNodeById(root, lastId);
		if (lastNode) {
			var lastIndices = freeElementIndices(lastNode, root);
			if (lastIndices) _elementSelection = { kind: 'free', freeIndices: lastIndices, freeSelector: freeElementSelector(lastNode, root), freeElementId: lastId };
		}
		_previewSideMajorTab = 'elements';
		renderPreviewSide();
	}
	persist();
	notify(result.newRootIds.length === 1 ? ('Duplicated as ' + result.newRootIds[0] + ' - edit its content or style.') : ('Duplicated ' + result.newRootIds.length + ' elements as a group.'), 'success');
	return true;
}
function freeSelectionInfo() {
	if (!DB.flyer || !DB.flyer.freeDesign || !_elementSelection || _elementSelection.kind !== 'free') return null;
	var root = freeRootForStage();
	if (!root) return null;
	var node = _elementSelection.freeElementId ? freeElementNodeById(root, _elementSelection.freeElementId) : null;
	if (!node) node = freeElementAtIndices(root, _elementSelection.freeIndices);
	if (!node) return null;
	return freeSelectionInfoFromNode(node, root);
}
function logoSelectionInfo() {
	if (!DB.flyer || !_elementSelection || _elementSelection.kind !== 'logo') return null;
	var settings = flyerLogoSettings(DB.flyer);
	if (!settings) return null;
	return {
		kind: 'logo', targetId: 'logo', logo: settings,
		label: 'IMG · ' + truncate(settings.alt || 'Company logo', 34),
		hidden: isTargetHidden(DB.flyer, 'logo'), linkUrl: ''
	};
}
function resolveElementSelectionInfo() {
	if (_elementSelection && _elementSelection.kind === 'logo') return logoSelectionInfo();
	return _elementSelection && _elementSelection.kind === 'free' ? freeSelectionInfo() : null;
}
function selectionDomNode(info) {
	var stage = el('fl-stage');
	if (!stage || !info) return null;
	if (info.kind === 'logo') return stage.querySelector('.fl-free-logo');
	if (info.kind === 'free') {
		var root = stage.querySelector('.fl-free-root');
		if (!root) return null;
		return freeElementNodeById(root, info.freeElementId) || freeElementAtIndices(root, info.freeIndices);
	}
	return null;
}
function currentFreeElementOverride(info) {
	if (!info || info.kind !== 'free' || !info.freeElementId || !DB.flyer) return null;
	return normalizeFreeElementOverride(DB.flyer.freeOverrides ? DB.flyer.freeOverrides[info.freeElementId] : null);
}
function updateFreeElementOverride(patch) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var info = freeSelectionInfo();
	if (!info || !info.freeElementId || !DB.flyer) return;
	var current = currentFreeElementOverride(info) || {};
	Object.keys(patch || {}).forEach(function (key) {
		var value = patch[key];
		if (value === '' || value === null || value === undefined) delete current[key];
		else current[key] = value;
	});
	var cleaned = normalizeFreeElementOverride(current) || {};
	var overrides = normalizeFreeOverrides(DB.flyer.freeOverrides || {}, DB.flyer);
	if (Object.keys(cleaned).length) overrides[info.freeElementId] = cleaned;
	else delete overrides[info.freeElementId];
	if (Object.keys(overrides).length) DB.flyer.freeOverrides = overrides;
	else delete DB.flyer.freeOverrides;
	renderAll();
	persist();
}
function resetFreeElementOverrideValue(elementId) {
	if (!DB.flyer || !elementId) return;
	var overrides = normalizeFreeOverrides(DB.flyer.freeOverrides || {}, DB.flyer);
	delete overrides[elementId];
	if (Object.keys(overrides).length) DB.flyer.freeOverrides = overrides;
	else delete DB.flyer.freeOverrides;
}
function freeElementNeedsInlineBlock(info) {
	var node = info && (info.node || selectionDomNode(info));
	if (!node || typeof getComputedStyle !== 'function') return false;
	try { return String(getComputedStyle(node).display || '').toLowerCase() === 'inline'; } catch (e) { return false; }
}
function changeFreeElementFontSize(factor) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var info = freeSelectionInfo();
	if (!info) return;
	var current = currentFreeElementOverride(info) || {};
	var baseU = current.fontSizeU;
	if (!baseU) {
		var metrics = freeStageDesignMetrics();
		var nodePx = 0;
		try { nodePx = parseFloat((getComputedStyle(info.node) || {}).fontSize || '0') || 0; } catch (e) { nodePx = 0; }
		baseU = nodePx > 0 && metrics && metrics.sourceUnitPx > 0 ? nodePx / metrics.sourceUnitPx : 3.6;
	}
	var nextU = clampFreeFontSizeU(baseU * factor);
	if (!nextU) return;
	updateFreeElementOverride({ fontSizeU: nextU });
}
function nudgeSelectedFreeElement(deltaXU, deltaYU) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var infos = selectedFreeElementInfos();
	if (!infos.length) return;
	var patches = {};
	infos.forEach(function (info) {
		if (!info.freeElementId) return;
		var current = currentFreeElementOverride(info) || {};
		var nextXU = clampFreeOffsetU((current.offsetXU || 0) + deltaXU);
		var nextYU = clampFreeOffsetU((current.offsetYU || 0) + deltaYU);
		var patch = { offsetXU: nextXU || '', offsetYU: nextYU || '' };
		if ((nextXU || nextYU) && (current.inlineBlock || freeElementNeedsInlineBlock(info))) patch.inlineBlock = true;
		patches[info.freeElementId] = patch;
	});
	if (!Object.keys(patches).length) return;
	applyFreeOverridePatches(patches);
	renderAll();
	persist();
}
function nudgeSelectedFreeElementByDirection(direction) {
	if (direction === 'left') nudgeSelectedFreeElement(-1, 0);
	else if (direction === 'right') nudgeSelectedFreeElement(1, 0);
	else if (direction === 'up') nudgeSelectedFreeElement(0, -1);
	else if (direction === 'down') nudgeSelectedFreeElement(0, 1);
}
var _dragReadoutHideTimer = null;
var _keyboardNudgeDirty = false;
var _keyboardNudgeFinalizeTimer = null;
function ensureDragReadout() {
	var node = el('fl-drag-readout');
	if (node) return node;
	node = document.createElement('div');
	node.id = 'fl-drag-readout';
	node.className = 'fl-drag-readout';
	node.setAttribute('aria-hidden', 'true');
	node.hidden = true;
	(document.body || document.documentElement).appendChild(node);
	return node;
}
function formatDragUnit(value) {
	var rounded = Math.round((Number(value) || 0) * 100) / 100;
	return (rounded > 0 ? '+' : '') + rounded.toFixed(2).replace(/\.?0+$/, '') + 'u';
}
function showElementMoveReadout(xU, yU, clientX, clientY) {
	var node = ensureDragReadout();
	if (_dragReadoutHideTimer) { clearTimeout(_dragReadoutHideTimer); _dragReadoutHideTimer = null; }
	node.textContent = 'X ' + formatDragUnit(xU) + '  ·  Y ' + formatDragUnit(yU);
	node.hidden = false;
	var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 1024;
	var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 768;
	var left = typeof clientX === 'number' ? clientX + 14 : 12;
	var top = typeof clientY === 'number' ? clientY + 16 : 12;
	left = Math.max(8, Math.min(viewportWidth - 150, left));
	top = Math.max(8, Math.min(viewportHeight - 36, top));
	node.style.left = Math.round(left) + 'px';
	node.style.top = Math.round(top) + 'px';
}
function hideElementMoveReadout() {
	if (_dragReadoutHideTimer) { clearTimeout(_dragReadoutHideTimer); _dragReadoutHideTimer = null; }
	var node = el('fl-drag-readout');
	if (node) node.hidden = true;
}
function scheduleElementMoveReadoutHide(delay) {
	if (_dragReadoutHideTimer) clearTimeout(_dragReadoutHideTimer);
	_dragReadoutHideTimer = setTimeout(function () { _dragReadoutHideTimer = null; hideElementMoveReadout(); }, delay || 900);
}
function updateFreePositionReadout(offsetXU, offsetYU, node) {
	var posLabel = el('fl-el-pos-label');
	if (posLabel) posLabel.textContent = 'Position (' + (Number(offsetXU) || 0).toFixed(1) + 'u, ' + (Number(offsetYU) || 0).toFixed(1) + 'u)';
	var rect = node && node.getBoundingClientRect ? node.getBoundingClientRect() : null;
	if (rect) showElementMoveReadout(offsetXU, offsetYU, rect.left + Math.min(rect.width / 2, 90), Math.max(8, rect.top - 30));
	else showElementMoveReadout(offsetXU, offsetYU, 12, 12);
}
function applyLiveFreeElementPosition(node, info, offsetXU, offsetYU, inlineBlock) {
	if (!node) return;
	if (inlineBlock) {
		try { node.style.setProperty('display', 'inline-block', 'important'); } catch (e) {}
	}
	try { node.style.setProperty('translate', 'calc(var(--u) * ' + (offsetXU || 0) + ') calc(var(--u) * ' + (offsetYU || 0) + ')', 'important'); } catch (e) {}
	positionStagePickBox(node, info);
	updateFreePositionReadout(offsetXU, offsetYU, node);
}
function nudgeSelectedFreeElementLive(deltaXU, deltaYU) {
	if (!canEditNow() || !DB.flyer) return false;
	var infos = selectedFreeElementInfos();
	if (!infos.length) return false;
	var patches = {};
	var liveItems = [];
	infos.forEach(function (info) {
		if (!info || !info.freeElementId) return;
		var current = currentFreeElementOverride(info) || {};
		var nextXU = clampFreeOffsetU((current.offsetXU || 0) + deltaXU);
		var nextYU = clampFreeOffsetU((current.offsetYU || 0) + deltaYU);
		var patch = { offsetXU: nextXU || '', offsetYU: nextYU || '' };
		var needsInlineBlock = !!((nextXU || nextYU) && (current.inlineBlock || freeElementNeedsInlineBlock(info)));
		if (needsInlineBlock) patch.inlineBlock = true;
		patches[info.freeElementId] = patch;
		liveItems.push({ info: info, node: info.node || selectionDomNode(info), nextXU: nextXU, nextYU: nextYU, inlineBlock: needsInlineBlock });
	});
	if (!liveItems.length) return false;
	applyFreeOverridePatches(patches);
	liveItems.forEach(function (liveItem) {
		if (!liveItem.node) return;
		if (liveItem.inlineBlock) { try { liveItem.node.style.setProperty('display', 'inline-block', 'important'); } catch (e) {} }
		try { liveItem.node.style.setProperty('translate', 'calc(var(--u) * ' + liveItem.nextXU + ') calc(var(--u) * ' + liveItem.nextYU + ')', 'important'); } catch (e) {}
	});
	if (liveItems.length === 1) {
		positionStagePickBox(liveItems[0].node, liveItems[0].info);
		updateFreePositionReadout(liveItems[0].nextXU, liveItems[0].nextYU, liveItems[0].node);
	} else {
		refreshStagePickBox();
		var lastLiveItem = liveItems[liveItems.length - 1];
		showElementMoveReadout(lastLiveItem.nextXU, lastLiveItem.nextYU, 12, 12);
	}
	_keyboardNudgeDirty = true;
	if (_keyboardNudgeFinalizeTimer) clearTimeout(_keyboardNudgeFinalizeTimer);
	_keyboardNudgeFinalizeTimer = setTimeout(function () { _keyboardNudgeFinalizeTimer = null; finalizeKeyboardNudge(); }, 500);
	return true;
}
function finalizeKeyboardNudge() {
	if (_keyboardNudgeFinalizeTimer) { clearTimeout(_keyboardNudgeFinalizeTimer); _keyboardNudgeFinalizeTimer = null; }
	if (!_keyboardNudgeDirty) return;
	_keyboardNudgeDirty = false;
	renderAll();
	persist();
	scheduleElementMoveReadoutHide(900);
}
function isTextEntryTarget(target) {
	if (!target || target === document.body || target === document.documentElement) return false;
	var tagName = String(target.tagName || '').toUpperCase();
	if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return true;
	return !!target.isContentEditable;
}
function hasOpenOverlayOrMenu() {
	var modalOverlay = el('fl-modal-overlay');
	if (modalOverlay && modalOverlay.style.display !== 'none') return true;
	return !!(document.querySelector('#fl-export-menu:not([hidden]), .fl-format-menu:not([hidden]), .fl-style-menu:not([hidden]), .fl-palette-menu:not([hidden]), .fl-actions-menu:not([hidden])'));
}
function handleElementArrowKeydown(event) {
	if (!event || event.defaultPrevented || event.ctrlKey || event.metaKey) return false;
	var key = event.key;
	if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'ArrowUp' && key !== 'ArrowDown') return false;
	if (!DB.flyer || !canEditNow() || _aiBusy || _agentRunActive) return false;
	if (isTextEntryTarget(event.target) || hasOpenOverlayOrMenu()) return false;
	var info = freeSelectionInfo();
	if (!info) return false;
	event.preventDefault();
	var stepU = event.shiftKey ? 5 : (event.altKey ? 0.25 : 1);
	var deltaXU = key === 'ArrowLeft' ? -stepU : (key === 'ArrowRight' ? stepU : 0);
	var deltaYU = key === 'ArrowUp' ? -stepU : (key === 'ArrowDown' ? stepU : 0);
	return nudgeSelectedFreeElementLive(deltaXU, deltaYU);
}
function handleElementArrowKeyup(event) {
	if (!event || !_keyboardNudgeDirty) return;
	var key = event.key;
	if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') finalizeKeyboardNudge();
}
function resetSelectedFreeElementPosition() {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var elementIds = selectedFreeElementIds();
	if (!elementIds.length) return;
	var patches = {};
	elementIds.forEach(function (elementId) { patches[elementId] = { offsetXU: '', offsetYU: '', inlineBlock: '' }; });
	applyFreeOverridePatches(patches);
	renderAll();
	persist();
}
function performDirectElementAction(action) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var info = resolveElementSelectionInfo();
	if (!info) { clearElementSelection(); return; }
	if (info.kind !== 'free') return;
	if (action === 'bigger') { changeFreeElementFontSize(1.18); return; }
	if (action === 'smaller') { changeFreeElementFontSize(0.86); return; }
	if (action === 'accent') { updateFreeElementOverride({ textColor: 'accent' }); return; }
	if (action === 'reset-ai' || action === 'reset') { resetElementOverride(); return; }
}
function setTargetHiddenState(targetId, hidden) {
	if (!DB.flyer || !targetId) return false;
	var hiddenIds = hiddenTargetIdList(DB.flyer);
	var index = hiddenIds.indexOf(targetId);
	if (hidden) { if (index === -1) hiddenIds.push(targetId); }
	else if (index > -1) hiddenIds.splice(index, 1);
	hiddenIds = normalizeHiddenTargetIds(hiddenIds, DB.flyer);
	if (hiddenIds.length) DB.flyer.hiddenTargetIds = hiddenIds;
	else delete DB.flyer.hiddenTargetIds;
	return true;
}
function setFreeElementHiddenState(elementId, hidden) {
	if (!DB.flyer || !elementId) return false;
	var hiddenIds = hiddenFreeElementIdList(DB.flyer);
	var index = hiddenIds.indexOf(elementId);
	if (hidden) { if (index === -1) hiddenIds.push(elementId); }
	else if (index > -1) hiddenIds.splice(index, 1);
	hiddenIds = normalizeHiddenFreeElementIds(hiddenIds, DB.flyer);
	if (hiddenIds.length) DB.flyer.hiddenFreeElementIds = hiddenIds;
	else delete DB.flyer.hiddenFreeElementIds;
	return true;
}
function elementHiddenLabelFor(kind, elementId) {
	if (kind === 'logo') {
		var logoSettings = flyerLogoSettings(DB.flyer);
		return logoSettings ? (logoSettings.alt || 'Company logo') : 'Company logo';
	}
	if (kind === 'free') {
		var root = freeRootForStage();
		var node = freeElementNodeById(root, elementId);
		return node ? freeElementLabel(node) : ('Free element ' + elementId);
	}
	return 'Element ' + elementId;
}
function toggleElementHiddenById(kind, elementId) {
	if (!canEditNow()) { notify('Read-only mode - the flyer cannot be changed.', 'warning'); return; }
	if (!DB.flyer || !elementId) return;
	var isHidden = kind === 'free' ? isFreeElementHidden(DB.flyer, elementId) : isTargetHidden(DB.flyer, elementId);
	if (kind === 'free') setFreeElementHiddenState(elementId, !isHidden);
	else setTargetHiddenState(elementId, !isHidden);
	var hiddenLabel = truncate(elementHiddenLabelFor(kind, elementId), 46);
	renderAll();
	persist();
	notify(hiddenLabel + (isHidden ? ' shown again.' : ' hidden - kept in the Elements list.'), 'info');
}
function toggleSelectedElementHidden() {
	if (!canEditNow()) { notify('Read-only mode - the flyer cannot be changed.', 'warning'); return; }
	var info = resolveElementSelectionInfo();
	if (!info) return;
	if (info.kind === 'free') toggleElementHiddenById('free', info.freeElementId);
	else if (info.kind === 'logo') toggleElementHiddenById('logo', 'logo');
}
function deleteSelectedElement() {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return false; }
	var info = resolveElementSelectionInfo();
	if (!info || !DB.flyer) { clearElementSelection(); return false; }
	if (info.kind === 'logo') {
		if (!DB.flyer.logo) return false;
		setTargetHiddenState('logo', false);
		delete DB.flyer.logo;
		_elementSelection = null;
		_multiSelectionFreeIds = [];
		renderAll();
		persist();
		notify('Deleted company logo.', 'info');
		return true;
	}
	if (info.kind === 'free') {
		if (!DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return false;
		var cleanSourceHtml = sanitizeFreeHtml(DB.flyer.freeDesign.html);
		if (!cleanSourceHtml) return false;
		var detachedRoot = document.createElement('div');
		detachedRoot.innerHTML = cleanSourceHtml;
		var targetNode = info.freeElementId ? detachedRoot.querySelector('[data-fl-element-id="' + info.freeElementId + '"]') : null;
		if (!targetNode) targetNode = freeElementAtIndices(detachedRoot, info.freeIndices);
		if (!targetNode || targetNode === detachedRoot) { notify('This free element could not be found.', 'warning'); return false; }
		var parentNode = targetNode.parentNode;
		if (parentNode) parentNode.removeChild(targetNode);
		var remainingFreeHtml = sanitizeFreeHtml(detachedRoot.innerHTML);
		var hasRemainingElement = !!detachedRoot.querySelector('*');
		var hasRemainingText = cleanText(detachedRoot.textContent || '', 40).length > 0;
		if (!remainingFreeHtml || (!hasRemainingElement && !hasRemainingText)) {
			notify('Keep at least one element in a free design - delete it in chat instead.', 'warning');
			return false;
		}
		DB.flyer.freeDesign.html = remainingFreeHtml;
		var remainingFreeOverrides = normalizeFreeOverrides(DB.flyer.freeOverrides || {}, DB.flyer);
		if (Object.keys(remainingFreeOverrides).length) DB.flyer.freeOverrides = remainingFreeOverrides;
		else delete DB.flyer.freeOverrides;
		var remainingHiddenFreeElements = normalizeHiddenFreeElementIds(DB.flyer.hiddenFreeElementIds || [], DB.flyer);
		if (remainingHiddenFreeElements.length) DB.flyer.hiddenFreeElementIds = remainingHiddenFreeElements;
		else delete DB.flyer.hiddenFreeElementIds;
		pruneFreeStaticLayoutEntries(DB.flyer);
		_elementSelection = null;
		_multiSelectionFreeIds = [];
		renderAll();
		persist();
		notify('Deleted ' + String(info.label || 'free element') + '.', 'info');
		return true;
	}
	return false;
}
function elementActionIcon(name) {
	var icons = {
		bigger: '<span class="fl-el-glyph" aria-hidden="true">A+</span>',
		smaller: '<span class="fl-el-glyph" aria-hidden="true">A−</span>',
		copy: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V5a2 2 0 0 1 2-2h10"></path></svg>',
		duplicate: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="2"></rect><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path><path d="M13.5 10.5v6M10.5 13.5h6"></path></svg>',
		hide: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"></path><path d="M4 4l16 16"></path><circle cx="12" cy="12" r="2.5"></circle></svg>',
		show: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"></path><circle cx="12" cy="12" r="3"></circle></svg>',
		delete: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6M14 11v6"></path></svg>',
		ai: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3l1.7 4.8L17.5 9.5l-4.8 1.7L11 16l-1.7-4.8L4.5 9.5l4.8-1.7L11 3Z"></path><path d="M18.5 15l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3Z"></path></svg>',
		text: '<span class="fl-el-glyph" aria-hidden="true">T</span>',
		alignAuto: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"></path></svg>',
		alignLeft: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 10h10M4 14h16M4 18h10"></path></svg>',
		alignCenter: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M7 10h10M4 14h16M7 18h10"></path></svg>',
		alignRight: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M10 10h10M4 14h16M10 18h10"></path></svg>',
		nudgeLeft: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"></path></svg>',
		nudgeUp: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"></path></svg>',
		nudgeDown: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"></path></svg>',
		nudgeRight: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>',
		layerBack: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 18h16M12 4v10M8 10l4 4 4-4"></path></svg>',
		layerBackward: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M8 15l4 4 4-4"></path></svg>',
		layerForward: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M8 9l4-4 4 4"></path></svg>',
		layerFront: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M12 20V10M8 14l4-4 4 4"></path></svg>',
		reset: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"></path><path d="M3 4v5h5"></path></svg>'
	};
	return icons[name] || '';
}
function formatFreeNumber(value) {
	var number = Number(value);
	if (!isFinite(number)) return '0';
	return String(Math.round(number * 100) / 100);
}
function freeElementTextColorHex(info, freeOverride) {
	var normalized = normalizeOverrideTextColor(freeOverride && freeOverride.textColor);
	if (normalized) {
		if (normalized === 'ink' || normalized === 'muted' || normalized === 'accent') return effectivePalette(DB.flyer)[normalized];
		return normalized;
	}
	var node = info && (info.node || selectionDomNode(info));
	if (node && typeof getComputedStyle === 'function') {
		try {
			var channels = cssColorChannels(getComputedStyle(node).color);
			if (channels) return rgbToHex(channels.r, channels.g, channels.b);
		} catch (e) {}
	}
	return effectivePalette(DB.flyer).ink;
}
function freeElementComputedFontSizeU(info) {
	var node = info && (info.node || selectionDomNode(info));
	var metrics = freeStageDesignMetrics();
	if (!node || !metrics || !metrics.sourceUnitPx) return 0;
	var pixelSize = 0;
	try { pixelSize = parseFloat(getComputedStyle(node).fontSize || '0') || 0; } catch (e) { pixelSize = 0; }
	return pixelSize > 0 ? Math.round((pixelSize / metrics.sourceUnitPx) * 10) / 10 : 0;
}
function setSelectedFreeElementOffsetInputs(rawX, rawY) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var info = freeSelectionInfo();
	if (!info) return;
	var current = currentFreeElementOverride(info) || {};
	var nextX = clampFreeOffsetU(rawX);
	var nextY = clampFreeOffsetU(rawY);
	var patch = { offsetXU: nextX || '', offsetYU: nextY || '' };
	if ((nextX || nextY) && (current.inlineBlock || freeElementNeedsInlineBlock(info))) patch.inlineBlock = true;
	updateFreeElementOverride(patch);
}
function elementBarHtml(info) {
	var isLogo = info.kind === 'logo';
	var isImageElement = !isLogo && !!info.isImageElement;
	var freeOverride = info.kind === 'free' ? (info.freeOverride || null) : null;
	var visibleId = info.kind === 'free' ? (info.freeElementId || '') : (info.targetId || '');
	var hasAnyOverride = !!freeOverride;
	var isHidden = !!info.hidden;
	var html = '<div class="fl-el-bar-head">' +
		'<span class="fl-el-title"><strong>' + esc(info.label) + '</strong>' + (isHidden ? '<span class="fl-el-hidden-badge">Hidden</span>' : '') + '</span>' +
		'<span class="fl-el-id-wrap" title="Element ID - mention this ID in chat to target only this element"><code class="fl-el-id-value" id="fl-el-id-value">' + esc(visibleId) + '</code><button type="button" class="fl-el-icon-btn fl-el-copy-id" data-el-act="copy-id" title="Copy element ID" aria-label="Copy element ID">' + elementActionIcon('copy') + '</button></span>' +
		'<button type="button" class="fl-el-close" data-el-act="close" aria-label="Close element actions" title="Close element actions">✕</button></div>';
	html += '<div class="fl-el-quick" role="group" aria-label="' + (isLogo ? 'Logo actions' : 'Selected element actions') + '">';
	if (!isLogo && !isImageElement) {
		html += '<button type="button" class="fl-el-icon-btn" data-el-act="direct" data-el-direct="bigger" title="Bigger" aria-label="Bigger - increase this element">' + elementActionIcon('bigger') + '</button>';
		html += '<button type="button" class="fl-el-icon-btn" data-el-act="direct" data-el-direct="smaller" title="Smaller" aria-label="Smaller - decrease this element">' + elementActionIcon('smaller') + '</button>';
		var canInlineEditText = freeElementCanEditText(info.node);
		html += '<button type="button" class="fl-el-icon-btn" data-el-act="edit-text" title="Edit text directly on the design (or double-click the text)" aria-label="Edit text directly"' + (canInlineEditText ? '' : ' disabled') + '>' + elementActionIcon('text') + '</button>';
	}
	if (!isLogo) {
		html += '<button type="button" class="fl-el-icon-btn fl-el-duplicate-btn" data-el-act="duplicate" title="Duplicate this element (Ctrl+D)" aria-label="Duplicate element">' + elementActionIcon('duplicate') + '</button>';
	}
	html += '<button type="button" class="fl-el-icon-btn fl-el-hide-btn' + (isHidden ? ' is-show' : '') + '" data-el-act="toggle-hidden" title="' + escAttr(isHidden ? 'Show element' : 'Hide element (stays in the Elements list)') + '" aria-label="' + escAttr(isHidden ? 'Show element' : 'Hide element') + '">' + elementActionIcon(isHidden ? 'show' : 'hide') + '</button>';
	var deleteTitle = isLogo ? 'Delete logo (Ctrl+Z restores it)' : 'Delete element (Ctrl+Z restores it)';
	html += '<button type="button" class="fl-el-icon-btn fl-el-delete-btn" data-el-act="delete" title="' + escAttr(deleteTitle) + '" aria-label="' + escAttr(deleteTitle) + '">' + elementActionIcon('delete') + '</button>';
	if (!isLogo) {
		if (!isImageElement) {
			html += '<span class="fl-el-quick-sep" aria-hidden="true"></span>';
			html += '<button type="button" class="fl-el-icon-btn fl-el-ai-btn" data-el-act="ai" data-el-ai="shorter" title="Rewrite shorter with AI" aria-label="Rewrite shorter with AI"' + (_aiBusy ? ' disabled' : '') + '>' + elementActionIcon('ai') + '</button>';
		}
		html += '<button type="button" class="fl-el-icon-btn" data-el-act="reset-override" title="Reset style changes" aria-label="Reset style changes"' + (hasAnyOverride ? '' : ' disabled') + '>' + elementActionIcon('reset') + '</button>';
	}
	html += '</div>';
	if (!isLogo) {
		html += '<div class="fl-el-link-row"><label class="fl-el-link-label" for="fl-el-url-input">Link URL</label>' +
			'<input type="text" class="fl-el-input fl-el-url-input" id="fl-el-url-input" value="' + escAttr(info.linkUrl || '') + '" placeholder="https://example.com" inputmode="url" autocomplete="off" spellcheck="false" title="If set, this element becomes clickable in exported HTML and print PDF. An A tag gets its href changed directly." aria-label="Link URL for selected element"></div>';
	}
	html += '<details class="fl-el-advanced" id="fl-el-advanced"><summary>' + (isLogo ? 'Logo settings <span class="fl-el-adv-hint">size, position, align</span>' : 'Style &amp; layout <span class="fl-el-adv-hint">color, size, position, layers</span>') + '</summary><div class="fl-el-advanced-body">';
	if (isLogo) {
		var logoInspector = info.logo || flyerLogoSettings(DB.flyer) || {};
		html += '<div class="fl-el-inspector" id="fl-el-inspector" data-inspector-kind="logo">';
		html += '<div class="fl-el-inspector-head"><span class="fl-el-inspector-title">Logo</span><span class="fl-el-badge">Image layer</span></div>';
		html += '<div class="fl-el-grid">';
		html += '<div class="fl-el-field"><span class="fl-el-label">Size</span><div class="fl-el-seg" role="group" aria-label="Logo size">';
		[{ id: 'small', label: 'Small' }, { id: 'medium', label: 'Medium' }, { id: 'large', label: 'Large' }].forEach(function (option) {
			var active = logoInspector.size === option.id;
			html += '<button type="button" class="fl-el-seg-btn' + (active ? ' active' : '') + '" data-el-logo-size="' + option.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + option.label + '</button>';
		});
		html += '</div></div>';
		html += '<div class="fl-el-field"><span class="fl-el-label">Position</span><div class="fl-el-seg" role="group" aria-label="Logo position">';
		[{ id: 'header', label: 'Header' }, { id: 'footer', label: 'Footer' }].forEach(function (option) {
			var active = logoInspector.placement === option.id;
			html += '<button type="button" class="fl-el-seg-btn' + (active ? ' active' : '') + '" data-el-logo-placement="' + option.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + option.label + '</button>';
		});
		html += '</div></div>';
		html += '<div class="fl-el-field fl-el-field-wide"><span class="fl-el-label">Alignment</span><div class="fl-el-seg" role="group" aria-label="Logo alignment">';
		[{ id: 'left', label: 'Left' }, { id: 'center', label: 'Center' }, { id: 'right', label: 'Right' }].forEach(function (option) {
			var active = logoInspector.align === option.id;
			html += '<button type="button" class="fl-el-seg-btn' + (active ? ' active' : '') + '" data-el-logo-align="' + option.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + option.label + '</button>';
		});
		html += '</div></div>';
		html += '</div>';
		html += '<div class="fl-el-inspector-foot"><span class="fl-el-note">The company logo is a top-level image layer; changes apply in preview and every export.</span></div>';
		html += '</div>';
	} else {
		var freeAlign = freeOverride && freeOverride.align ? freeOverride.align : '';
		var freePreset = freeOverride && freeOverride.preset ? freeOverride.preset : '';
		var freeWidthU = freeOverride && freeOverride.widthU ? freeOverride.widthU : 0;
		var freeHeightU = freeOverride && freeOverride.heightU ? freeOverride.heightU : 0;
		var freeIgnoreAspectRatio = !!(freeOverride && freeOverride.ignoreAspectRatio === true);
		var freeOffsetX = freeOverride && freeOverride.offsetXU ? freeOverride.offsetXU : 0;
		var freeOffsetY = freeOverride && freeOverride.offsetYU ? freeOverride.offsetYU : 0;
		var layerPreviousSibling = info.node ? info.node.previousElementSibling : null;
		var layerNextSibling = info.node ? info.node.nextElementSibling : null;
		var freeColorHex = freeElementTextColorHex(info, freeOverride);
		var freeColorIsOverride = !!(freeOverride && freeOverride.textColor);
		var freeAutoFontSizeU = freeElementComputedFontSizeU(info);
		var freeFontSizeValue = freeOverride && freeOverride.fontSizeU ? freeOverride.fontSizeU : freeAutoFontSizeU;
		var currentSizeU = freeElementCurrentSizeUnits(info, info.node || selectionDomNode(info), freeStageDesignMetrics());
		var freeWidthValue = freeOverride && freeOverride.widthU ? freeOverride.widthU : currentSizeU.widthU;
		var freeHeightValue = freeOverride && freeOverride.heightU ? freeOverride.heightU : currentSizeU.heightU;
		html += '<div class="fl-el-inspector" id="fl-el-inspector" data-inspector-kind="free">';
		html += '<div class="fl-el-inspector-head"><span class="fl-el-inspector-title">' + (isImageElement ? 'Image' : 'Style') + '</span><span class="fl-el-badge">' + (isImageElement ? (info.imageUrl ? 'Image' : 'Image area') : 'Live') + '</span></div>';
		if (isImageElement) {
			html += '<div class="fl-el-field fl-el-field-wide"><label class="fl-el-label" for="fl-el-image-url-input">Image URL</label><div class="fl-el-input-row"><input type="text" class="fl-el-input fl-el-url-input" id="fl-el-image-url-input" value="' + escAttr(info.imageUrl || '') + '" placeholder="Paste an image URL (https://...)" inputmode="url" autocomplete="off" spellcheck="false" aria-label="Image URL for selected element"></div>' + (!info.imageUrl ? '<span class="fl-el-field-hint">Empty image area. Paste a URL to fill it, or clear the URL to return to an image area.</span>' : '') + '</div>';
		} else {
			html += '<div class="fl-el-style-row"><label class="fl-el-field"><span class="fl-el-label">Style</span><select class="fl-el-select" id="fl-el-free-preset" aria-label="Style preset"><option value="">Natural AI style</option>' +
				FREE_QUICK_STYLES.map(function (option) { return '<option value="' + escAttr(option.id) + '"' + (freePreset === option.id ? ' selected' : '') + '>' + esc(option.label) + '</option>'; }).join('') +
				'</select></label>';
			html += '<div class="fl-el-field"><span class="fl-el-label">Align</span><div class="fl-el-seg fl-el-seg-icons" role="group" aria-label="Alignment">';
			[{ id: '', label: 'Auto', icon: 'alignAuto' }, { id: 'left', label: 'Left', icon: 'alignLeft' }, { id: 'center', label: 'Center', icon: 'alignCenter' }, { id: 'right', label: 'Right', icon: 'alignRight' }].forEach(function (option) {
				var active = freeAlign === option.id;
				html += '<button type="button" class="fl-el-seg-btn fl-el-seg-icon' + (active ? ' active' : '') + '" data-el-align="' + (option.id || 'auto') + '" aria-label="' + escAttr(option.label + ' alignment') + '" title="' + escAttr(option.label + ' alignment') + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + elementActionIcon(option.icon) + '</button>';
			});
			html += '</div></div></div>';
			html += '<div class="fl-el-style-row fl-el-style-row-colors"><div class="fl-el-field"><span class="fl-el-label">Text color</span><div class="fl-el-color-control">';
			html += '<label class="fl-el-color-swatch" title="Pick a text color"><input type="color" id="fl-el-text-color-input" value="' + escAttr(freeColorHex) + '" aria-label="Text color"></label>';
			html += '<input type="text" class="fl-el-input fl-el-color-hex" id="fl-el-text-color-hex" value="' + escAttr(freeColorHex) + '" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Text color hex value">';
			html += '<button type="button" class="fl-el-icon-btn fl-el-reset-btn" data-el-color-reset title="Use natural text color" aria-label="Use natural text color"' + (freeColorIsOverride ? '' : ' disabled') + '>' + elementActionIcon('reset') + '</button>';
			html += '</div></div>';
			html += '<label class="fl-el-field"><span class="fl-el-label">Font size</span><div class="fl-el-number-control"><input type="number" class="fl-el-input" id="fl-el-font-size-input" min="1.2" max="35" step="0.1" value="' + escAttr(formatFreeNumber(freeFontSizeValue)) + '" placeholder="Auto" aria-label="Font size in u units"><span class="fl-el-unit">u</span></div></label></div>';
		}
		html += '<div class="fl-el-section"><div class="fl-el-section-head"><span class="fl-el-label" id="fl-el-size-label">Size</span><button type="button" class="fl-el-icon-btn" data-el-resize="reset-size"' + ((freeWidthU || freeHeightU) ? '' : ' disabled') + ' title="Reset width and height" aria-label="Reset width and height">' + elementActionIcon('reset') + '</button></div>';
		html += '<div class="fl-el-pair-row"><label class="fl-el-mini-field"><span class="fl-el-mini-label">W</span><div class="fl-el-number-control"><input type="number" class="fl-el-input" id="fl-el-width-input" min="0.5" max="300" step="0.5" value="' + escAttr(formatFreeNumber(freeWidthValue)) + '" aria-label="Width in u units"><span class="fl-el-unit">u</span></div></label>';
		html += '<label class="fl-el-mini-field"><span class="fl-el-mini-label">H</span><div class="fl-el-number-control"><input type="number" class="fl-el-input" id="fl-el-height-input" min="0.5" max="300" step="0.5" value="' + escAttr(formatFreeNumber(freeHeightValue)) + '" aria-label="Height in u units"><span class="fl-el-unit">u</span></div></label></div>';
		if (isImageElement) {
			html += '<label class="fl-el-check-row" for="fl-el-ignore-aspect" title="Off: changing width or height resizes the image proportionally. On: width and height resize independently."><input type="checkbox" id="fl-el-ignore-aspect"' + (freeIgnoreAspectRatio ? ' checked' : '') + '><span>Don&#39;t preserve aspect ratio</span></label>';
		}
		html += '</div>';
		html += '<div class="fl-el-section"><div class="fl-el-section-head"><span class="fl-el-label" id="fl-el-pos-label">Position' + ((freeOffsetX || freeOffsetY) ? ' (' + freeOffsetX.toFixed(1) + 'u, ' + freeOffsetY.toFixed(1) + 'u)' : '') + '</span><button type="button" class="fl-el-icon-btn" data-el-act="reset-move"' + ((freeOffsetX || freeOffsetY) ? '' : ' disabled') + ' title="Reset position" aria-label="Reset position">' + elementActionIcon('reset') + '</button></div>';
		html += '<div class="fl-el-pair-row"><label class="fl-el-mini-field"><span class="fl-el-mini-label">X</span><div class="fl-el-number-control"><input type="number" class="fl-el-input" id="fl-el-offset-x-input" step="0.5" value="' + escAttr(formatFreeNumber(freeOffsetX)) + '" aria-label="Horizontal offset in u units"><span class="fl-el-unit">u</span></div></label>';
		html += '<label class="fl-el-mini-field"><span class="fl-el-mini-label">Y</span><div class="fl-el-number-control"><input type="number" class="fl-el-input" id="fl-el-offset-y-input" step="0.5" value="' + escAttr(formatFreeNumber(freeOffsetY)) + '" aria-label="Vertical offset in u units"><span class="fl-el-unit">u</span></div></label></div>';
		html += '<div class="fl-el-nudge-row">';
		[{ id: 'left', label: 'Move left 1u', icon: 'nudgeLeft' }, { id: 'up', label: 'Move up 1u', icon: 'nudgeUp' }, { id: 'down', label: 'Move down 1u', icon: 'nudgeDown' }, { id: 'right', label: 'Move right 1u', icon: 'nudgeRight' }].forEach(function (option) {
			html += '<button type="button" class="fl-el-icon-btn" data-el-act="nudge" data-el-nudge="' + option.id + '" title="' + escAttr(option.label) + '" aria-label="' + escAttr(option.label) + '">' + elementActionIcon(option.icon) + '</button>';
		});
		html += '<span class="fl-el-hint">1u steps · Shift 5u</span></div></div>';
		html += '<div class="fl-el-section"><div class="fl-el-section-head"><span class="fl-el-label">Layer</span><span class="fl-el-hint">back to front</span></div><div class="fl-el-layer-row">';
		html += '<button type="button" class="fl-el-icon-btn" data-el-layer="back"' + (layerPreviousSibling ? '' : ' disabled') + ' title="Send to back" aria-label="Send to back">' + elementActionIcon('layerBack') + '</button>';
		html += '<button type="button" class="fl-el-icon-btn" data-el-layer="backward"' + (layerPreviousSibling ? '' : ' disabled') + ' title="Move back one layer" aria-label="Move back one layer">' + elementActionIcon('layerBackward') + '</button>';
		html += '<button type="button" class="fl-el-icon-btn" data-el-layer="forward"' + (layerNextSibling ? '' : ' disabled') + ' title="Move forward one layer" aria-label="Move forward one layer">' + elementActionIcon('layerForward') + '</button>';
		html += '<button type="button" class="fl-el-icon-btn" data-el-layer="front"' + (layerNextSibling ? '' : ' disabled') + ' title="Bring to front" aria-label="Bring to front">' + elementActionIcon('layerFront') + '</button>';
		html += '</div></div>';
		html += '</div>';
	}
	html += '</div></details>';
	return html;
}
function positionStagePickBox(node, info) {
	var box = el('fl-stage-pick-box');
	var wrap = el('fl-stage-wrap');
	if (!box || !wrap) return;
	if (!node || !info || !wrap.contains(node) || _inlineTextEdit) { box.hidden = true; box.classList.remove('is-resizable'); return; }
	var nodeRect = node.getBoundingClientRect();
	var wrapRect = wrap.getBoundingClientRect();
	if (!nodeRect || !isFinite(nodeRect.width) || !isFinite(nodeRect.height) || (nodeRect.width <= 0 && nodeRect.height <= 0)) { box.hidden = true; return; }
	box.style.left = Math.round(nodeRect.left - wrapRect.left - (wrap.clientLeft || 0) + (wrap.scrollLeft || 0)) + 'px';
	box.style.top = Math.round(nodeRect.top - wrapRect.top - (wrap.clientTop || 0) + (wrap.scrollTop || 0)) + 'px';
	box.style.width = Math.max(4, Math.round(nodeRect.width)) + 'px';
	box.style.height = Math.max(4, Math.round(nodeRect.height)) + 'px';
	box.hidden = false;
	var resizableSelection = info.kind === 'free' && canEditNow() && !_aiBusy && !_agentRunActive;
	box.classList.toggle('is-resizable', resizableSelection);
	if (resizableSelection) ensureStageResizeHandles();
}
function refreshStagePickBox() {
	var box = el('fl-stage-pick-box');
	if (!box) return;
	if (!DB.flyer || !canEditNow()) { box.hidden = true; return; }
	if (_multiSelectionFreeIds.length > 1) {
		var multiInfos = selectedFreeElementInfos();
		if (multiInfos.length > 1) { positionStageMultiPickBox(multiInfos); return; }
	}
	if (!_elementSelection) { box.hidden = true; return; }
	var info = resolveElementSelectionInfo();
	positionStagePickBox(info ? selectionDomNode(info) : null, info);
}
function renderElementBar() {
	var bar = el('fl-element-bar');
	var stage = el('fl-stage');
	var revealSelection = _revealElementListSelection;
	_revealElementListSelection = false;
	if (stage) {
		var picked = stage.querySelectorAll('.fl-picked');
		for (var i = 0; i < picked.length; i++) picked[i].classList.remove('fl-picked');
	}
	if (!bar) {
		positionStagePickBox(null, null);
		return;
	}
	pruneMultiSelectionState();
	var canInspect = !!(DB.flyer && canEditNow() && stage && stage.querySelector('.fl-flyer'));
	if (canInspect && _multiSelectionFreeIds.length > 1) {
		var multiInfos = selectedFreeElementInfos();
		if (multiInfos.length > 1) {
			multiInfos.forEach(function (selectedInfo) { if (selectedInfo.node) selectedInfo.node.classList.add('fl-picked'); });
			bar.hidden = false;
			bar.innerHTML = multiElementBarHtml(multiInfos);
			syncElementListSelection(null, revealSelection);
			positionStageMultiPickBox(multiInfos);
			return;
		}
	}
	var info = canInspect ? resolveElementSelectionInfo() : null;
	if (!info) {
		if (!DB.flyer) { _elementSelection = null; _multiSelectionFreeIds = []; }
		bar.hidden = true;
		bar.innerHTML = '';
		syncElementListSelection(null);
		positionStagePickBox(null, null);
		return;
	}
	var node = selectionDomNode(info);
	if (!node) {
		_elementSelection = null;
		_multiSelectionFreeIds = [];
		bar.hidden = true;
		bar.innerHTML = '';
		syncElementListSelection(null);
		positionStagePickBox(null, null);
		return;
	}
	node.classList.add('fl-picked');
	bar.hidden = false;
	bar.innerHTML = elementBarHtml(info);
	var advancedDetails = bar.querySelector ? bar.querySelector('.fl-el-advanced') : null;
	if (advancedDetails) {
		advancedDetails.open = !!_elementAdvancedOpen;
		advancedDetails.addEventListener('toggle', function () { _elementAdvancedOpen = !!advancedDetails.open; });
	}
	syncElementListSelection(info, revealSelection);
	positionStagePickBox(node, info);
}
function clearElementSelection() {
	_elementSelection = null;
	_multiSelectionFreeIds = [];
	renderElementBar();
}
function selectFreeElement(element, root) {
	var indices = freeElementIndices(element, root);
	if (!indices) return;
	_multiSelectionFreeIds = [];
	_elementSelection = {
		kind: 'free', freeIndices: indices, freeSelector: freeElementSelector(element, root),
		freeElementId: freeElementIdOf(element)
	};
	_revealElementListSelection = true;
	_previewSideMajorTab = 'elements';
	renderPreviewSide();
}
function selectLogoElement() {
	if (!DB.flyer || !flyerLogoSettings(DB.flyer)) return;
	_multiSelectionFreeIds = [];
	_elementSelection = { kind: 'logo', targetId: 'logo' };
	_revealElementListSelection = true;
	_previewSideMajorTab = 'elements';
	renderPreviewSide();
}
function selectElementFromList(kind, elementId, toggleMulti) {
	if (!DB.flyer || !elementId) return;
	if (kind === 'logo') { selectLogoElement(); return; }
	if (kind === 'free') {
		var root = freeRootForStage();
		var node = freeElementNodeById(root, elementId);
		if (!node) return;
		if (toggleMulti) { toggleFreeElementSelection(elementId); return; }
		selectFreeElement(node, root);
	}
}
var _stageDragState = null;
var _suppressStageClick = false;
var STAGE_DRAG_THRESHOLD_PX = 2;
function stageFlyerScaleForDrag() {
	var scaler = el('fl-scaler');
	var format = formatById(DB.format);
	var rect = scaler ? scaler.getBoundingClientRect() : null;
	if (!rect || !rect.width || !format || !format.w) return 1;
	return rect.width / format.w;
}
function freeStageDesignMetrics() {
	var format = formatById(DB.format);
	var stageScale = stageFlyerScaleForDrag();
	var root = freeRootForStage();
	var fitScale = 1;
	var sourceWidth = format && format.w ? format.w : 1080;
	if (root) {
		var dataFitScale = parseFloat(root.getAttribute('data-fl-fit-scale') || '');
		var dataSourceWidth = parseFloat(root.getAttribute('data-fl-source-width') || '');
		if (isFinite(dataFitScale) && dataFitScale > 0) fitScale = dataFitScale;
		if (isFinite(dataSourceWidth) && dataSourceWidth > 0) sourceWidth = dataSourceWidth;
	}
	var sourceUnitPx = sourceWidth / 100;
	return { fitScale: fitScale, sourceUnitPx: sourceUnitPx, unitScreenPx: sourceUnitPx * fitScale * stageScale };
}
var RESIZE_HANDLE_DIRECTIONS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
var _inlineTextEdit = null;
function ensureStageResizeHandles() {
	var box = el('fl-stage-pick-box');
	if (!box) return;
	if (box.querySelector('.fl-resize-handle')) return;
	RESIZE_HANDLE_DIRECTIONS.forEach(function (direction) {
		var handle = document.createElement('span');
		handle.className = 'fl-resize-handle';
		handle.setAttribute('data-resize-dir', direction);
		handle.setAttribute('aria-hidden', 'true');
		box.appendChild(handle);
	});
}
function freeElementCurrentSizeUnits(info, node, metrics) {
	var currentOverride = currentFreeElementOverride(info) || {};
	var widthU = Number(currentOverride.widthU) || 0;
	var heightU = Number(currentOverride.heightU) || 0;
	var unitPx = metrics && metrics.unitScreenPx ? metrics.unitScreenPx : 0;
	var targetNode = node || (info && (info.node || selectionDomNode(info)));
	if ((!widthU || !heightU) && targetNode && unitPx > 0) {
		var rect = targetNode.getBoundingClientRect();
		if (!widthU && rect && rect.width > 0) widthU = Math.round((rect.width / unitPx) * 100) / 100;
		if (!heightU && rect && rect.height > 0) heightU = Math.round((rect.height / unitPx) * 100) / 100;
	}
	if (!widthU) widthU = 10;
	if (!heightU) heightU = 10;
	return { widthU: widthU, heightU: heightU };
}
function freeElementResizeKeepsAspect(info) {
	if (!info || info.kind !== 'free' || !info.isImageElement) return false;
	var currentOverride = currentFreeElementOverride(info) || {};
	return currentOverride.ignoreAspectRatio !== true;
}
function freeElementResizeAspectRatio(info, node, metrics) {
	var currentSize = freeElementCurrentSizeUnits(info, node, metrics);
	var aspectRatio = currentSize.widthU > 0 && currentSize.heightU > 0 ? currentSize.widthU / currentSize.heightU : 1;
	return isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;
}
function freeAspectSizeFromWidth(widthU, aspectRatio) {
	var safeAspectRatio = isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;
	var width = clampFreeSizeU(widthU);
	var height = width / safeAspectRatio;
	if (height < 0.5) { height = 0.5; width = clampFreeSizeU(height * safeAspectRatio); }
	if (height > 300) { height = 300; width = clampFreeSizeU(height * safeAspectRatio); }
	return { widthU: clampFreeSizeU(width), heightU: clampFreeSizeU(height) };
}
function freeAspectSizeFromHeight(heightU, aspectRatio) {
	var safeAspectRatio = isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;
	var height = clampFreeSizeU(heightU);
	var width = height * safeAspectRatio;
	if (width < 0.5) { width = 0.5; height = clampFreeSizeU(width / safeAspectRatio); }
	if (width > 300) { width = 300; height = clampFreeSizeU(width / safeAspectRatio); }
	return { widthU: clampFreeSizeU(width), heightU: clampFreeSizeU(height) };
}
function showElementResizeReadout(widthU, heightU, node) {
	var readout = ensureDragReadout();
	if (_dragReadoutHideTimer) { clearTimeout(_dragReadoutHideTimer); _dragReadoutHideTimer = null; }
	var widthNumber = Math.round((Number(widthU) || 0) * 100) / 100;
	var heightNumber = Math.round((Number(heightU) || 0) * 100) / 100;
	readout.textContent = 'W ' + widthNumber + 'u × H ' + heightNumber + 'u';
	readout.hidden = false;
	var rect = node && node.getBoundingClientRect ? node.getBoundingClientRect() : null;
	var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 1024;
	var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 768;
	var left = rect ? rect.right - 20 : 12;
	var top = rect ? Math.max(8, rect.top - 30) : 12;
	left = Math.max(8, Math.min(viewportWidth - 170, left));
	top = Math.max(8, Math.min(viewportHeight - 36, top));
	readout.style.left = Math.round(left) + 'px';
	readout.style.top = Math.round(top) + 'px';
}
function applyLiveFreeElementResize(node, info, directionText, widthU, heightU, offsetXU, offsetYU, inlineBlock, lockAspect) {
	if (!node) return;
	var direction = String(directionText || '');
	var horizontal = !!lockAspect || direction.indexOf('e') > -1 || direction.indexOf('w') > -1;
	var vertical = !!lockAspect || direction.indexOf('n') > -1 || direction.indexOf('s') > -1;
	if (inlineBlock) { try { node.style.setProperty('display', 'inline-block', 'important'); } catch (e) {} }
	if (horizontal) {
		try {
			node.style.setProperty('width', 'calc(var(--u) * ' + clampFreeSizeU(widthU) + ')', 'important');
			node.style.setProperty('max-width', 'none', 'important');
			node.style.setProperty('min-width', '0', 'important');
		} catch (e) {}
	}
	if (vertical) {
		try {
			node.style.setProperty('height', 'calc(var(--u) * ' + clampFreeSizeU(heightU) + ')', 'important');
			node.style.setProperty('max-height', 'none', 'important');
			node.style.setProperty('min-height', '0', 'important');
		} catch (e) {}
	}
	try { node.style.setProperty('translate', 'calc(var(--u) * ' + (offsetXU || 0) + ') calc(var(--u) * ' + (offsetYU || 0) + ')', 'important'); } catch (e) {}
	positionStagePickBox(node, info);
	showElementResizeReadout(widthU, heightU, node);
}
function freeElementCanEditText(node) {
	if (!node || !node.getAttribute) return false;
	var tagName = String(node.tagName || '').toLowerCase();
	if (tagName === 'img' || tagName === 'svg' || tagName === 'br' || tagName === 'hr') return false;
	if (node.namespaceURI === 'http://www.w3.org/2000/svg') return false;
	if (!cleanText(node.textContent || '', 200)) return false;
	if (!node.querySelector || !node.querySelector('[data-fl-element-id]')) return true;
	var outerTag = String(node.tagName || '').toUpperCase();
	if (!/^(H1|H2|H3|H4|H5|H6|P|SPAN|STRONG|EM|B|I|U|S|SMALL|MARK|A|LI|TD|TH|BLOCKQUOTE|FIGCAPTION)$/.test(outerTag)) return false;
	var nestedSelectableNodes = node.querySelectorAll('[data-fl-element-id]');
	for (var i = 0; i < nestedSelectableNodes.length; i++) {
		var nestedTag = String(nestedSelectableNodes[i].tagName || '').toUpperCase();
		if (!/^(SPAN|STRONG|EM|B|I|U|S|SMALL|MARK|A|SUP|SUB)$/.test(nestedTag)) return false;
	}
	return true;
}
function removeInlineTextEditNodeState(node, state) {
	if (!node) return;
	if (state) {
		if (state.onKeyDown) node.removeEventListener('keydown', state.onKeyDown);
		if (state.onPaste) node.removeEventListener('paste', state.onPaste);
		if (state.onBlur) node.removeEventListener('blur', state.onBlur);
	}
	node.removeAttribute('contenteditable');
	node.removeAttribute('spellcheck');
	node.removeAttribute('aria-label');
	node.classList.remove('fl-text-editing');
}
function startInlineTextEdit(node) {
	if (!canEditNow() || !DB.flyer || _aiBusy || _agentRunActive) return false;
	var info = freeSelectionInfo();
	if (!info || !info.freeElementId) return false;
	var root = freeRootForStage();
	if (!root || !node || !root.contains(node)) node = info.node || selectionDomNode(info);
	if (!node || !root.contains(node)) return false;
	if (!freeElementCanEditText(node)) { notify('Select a text element to edit its words directly.', 'info'); return false; }
	if (_inlineTextEdit) finishInlineTextEdit();
	var elementId = freeElementIdOf(node);
	if (!elementId) return false;
	var state = { elementId: elementId, node: node, originalText: node.textContent || '' };
	state.onKeyDown = function (editEvent) {
		if (!editEvent) return;
		if (editEvent.key === 'Escape') { editEvent.preventDefault(); editEvent.stopPropagation(); cancelInlineTextEdit(); return; }
		if (editEvent.key === 'Enter' && (editEvent.ctrlKey || editEvent.metaKey)) { editEvent.preventDefault(); editEvent.stopPropagation(); finishInlineTextEdit(); return; }
	};
	state.onPaste = function (editEvent) {
		if (!editEvent || !editEvent.clipboardData) return;
		editEvent.preventDefault();
		var plainText = String(editEvent.clipboardData.getData('text/plain') || '');
		if (!plainText) return;
		try { document.execCommand('insertText', false, plainText); } catch (e) {}
	};
	state.onBlur = function () { if (_inlineTextEdit && _inlineTextEdit.node === node) finishInlineTextEdit(); };
	_inlineTextEdit = state;
	node.classList.add('fl-text-editing');
	node.setAttribute('contenteditable', 'true');
	node.setAttribute('spellcheck', 'false');
	node.setAttribute('aria-label', 'Edit flyer text');
	node.addEventListener('keydown', state.onKeyDown);
	node.addEventListener('paste', state.onPaste);
	node.addEventListener('blur', state.onBlur);
	try { node.focus({ preventScroll: true }); } catch (e) { try { node.focus(); } catch (e2) {} }
	try {
		var selection = window.getSelection ? window.getSelection() : null;
		var range = document.createRange ? document.createRange() : null;
		if (selection && range) { range.selectNodeContents(node); range.collapse(false); selection.removeAllRanges(); selection.addRange(range); }
	} catch (e3) {}
	renderElementBar();
	return true;
}
function finishInlineTextEdit() {
	var state = _inlineTextEdit;
	if (!state) return false;
	_inlineTextEdit = null;
	var node = state.node;
	if (node) removeInlineTextEditNodeState(node, state);
	if (!DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html || !state.elementId) { renderAll(); return false; }
	var detachedRoot = document.createElement('div');
	detachedRoot.innerHTML = sanitizeFreeHtml(DB.flyer.freeDesign.html);
	var sourceNode = detachedRoot.querySelector('[data-fl-element-id="' + state.elementId + '"]');
	if (!sourceNode) { renderAll(); return false; }
	var editedInnerHtml = '';
	if (node) {
		var cleanClone = node.cloneNode(true);
		var overlayNodes = cleanClone.querySelectorAll ? cleanClone.querySelectorAll('.fl-el-link-overlay, [data-fl-link-source]') : [];
		for (var i = overlayNodes.length - 1; i >= 0; i--) if (overlayNodes[i].parentNode) overlayNodes[i].parentNode.removeChild(overlayNodes[i]);
		if (cleanClone.classList) cleanClone.classList.remove('fl-picked');
		if (cleanClone.classList) cleanClone.classList.remove('fl-text-editing');
		editedInnerHtml = sanitizeFreeHtml(cleanClone.innerHTML || '');
	}
	sourceNode.innerHTML = editedInnerHtml;
	var nextHtml = sanitizeFreeHtml(detachedRoot.innerHTML);
	if (!nextHtml) { renderAll(); return false; }
	if (nextHtml === DB.flyer.freeDesign.html) { renderAll(); return false; }
	DB.flyer.freeDesign.html = nextHtml;
	renderAll();
	persist();
	notify('Text updated directly on the design.', 'success');
	return true;
}
function cancelInlineTextEdit() {
	var state = _inlineTextEdit;
	if (!state) return false;
	_inlineTextEdit = null;
	removeInlineTextEditNodeState(state.node, state);
	renderAll();
	return true;
}
function startInlineTextEditForSelection() {
	var info = resolveElementSelectionInfo();
	if (!info || info.kind !== 'free') return false;
	var node = selectionDomNode(info);
	if (!node) return false;
	return startInlineTextEdit(node);
}
function handleStageDoubleClick(event) {
	if (!DB.flyer || !canEditNow() || _aiBusy || _agentRunActive || _inlineTextEdit) return;
	var target = event.target && event.target.nodeType === 1 ? event.target : null;
	if (!target || (target.closest && target.closest('#fl-element-bar'))) return;
	var root = freeRootForStage();
	if (!root || !root.contains(target)) return;
	var node = closestFreeElementWithId(target, root);
	if (!node || node === root || !freeElementIdOf(node)) return;
	if (!freeElementCanEditText(node)) return;
	event.preventDefault();
	selectFreeElement(node, root);
	startInlineTextEdit(node);
}
function moveSelectedFreeElementLayer(layerAction) {
	if (!canEditNow()) { notify('Read-only mode - the flyer cannot be changed.', 'warning'); return false; }
	var info = freeSelectionInfo();
	if (!info || !info.freeElementId || !DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return false;
	var detachedRoot = document.createElement('div');
	detachedRoot.innerHTML = sanitizeFreeHtml(DB.flyer.freeDesign.html);
	var targetNode = detachedRoot.querySelector('[data-fl-element-id="' + info.freeElementId + '"]');
	if (!targetNode || !targetNode.parentNode) return false;
	var parentNode = targetNode.parentNode;
	var moved = false;
	if (layerAction === 'front') {
		if (targetNode.nextElementSibling) { parentNode.appendChild(targetNode); moved = true; }
	} else if (layerAction === 'back') {
		if (targetNode.previousElementSibling) { parentNode.insertBefore(targetNode, parentNode.firstChild); moved = true; }
	} else if (layerAction === 'forward') {
		var nextSibling = targetNode.nextElementSibling;
		if (nextSibling) { parentNode.insertBefore(targetNode, nextSibling.nextSibling); moved = true; }
	} else if (layerAction === 'backward') {
		var previousSibling = targetNode.previousElementSibling;
		if (previousSibling) { parentNode.insertBefore(targetNode, previousSibling); moved = true; }
	}
	if (!moved) { notify('Layer is already at the edge of its sibling stack.', 'info'); return false; }
	DB.flyer.freeDesign.html = sanitizeFreeHtml(detachedRoot.innerHTML);
	renderAll();
	persist();
	var layerLabels = { front: 'brought to front', back: 'sent to back', forward: 'moved forward one layer', backward: 'moved back one layer' };
	notify('Layer ' + (layerLabels[layerAction] || 'reordered') + '.', 'info');
	return true;
}
function resizeSelectedFreeElementBy(deltaWidthU, deltaHeightU) {
	if (!canEditNow()) { notify('Read-only mode - the flyer cannot be changed.', 'warning'); return; }
	var info = freeSelectionInfo();
	if (!info || !info.freeElementId) return;
	var node = info.node || selectionDomNode(info);
	var metrics = freeStageDesignMetrics();
	var sizeNow = freeElementCurrentSizeUnits(info, node, metrics);
	var resizedPatch = {};
	if (freeElementResizeKeepsAspect(info)) {
		var aspectRatio = freeElementResizeAspectRatio(info, node, metrics);
		var fittedSize = null;
		if (deltaWidthU) fittedSize = freeAspectSizeFromWidth(sizeNow.widthU + deltaWidthU, aspectRatio);
		else if (deltaHeightU) fittedSize = freeAspectSizeFromHeight(sizeNow.heightU + deltaHeightU, aspectRatio);
		if (fittedSize) { resizedPatch.widthU = fittedSize.widthU; resizedPatch.heightU = fittedSize.heightU; }
	} else {
		if (deltaWidthU) resizedPatch.widthU = clampFreeSizeU(sizeNow.widthU + deltaWidthU);
		if (deltaHeightU) resizedPatch.heightU = clampFreeSizeU(sizeNow.heightU + deltaHeightU);
	}
	if (Object.keys(resizedPatch).length) updateFreeElementOverride(resizedPatch);
}

function handleStageClick(event) {
	if (_suppressStageClick) { if (event.isTrusted) { _suppressStageClick = false; return; } }
	if (!DB.flyer || !canEditNow()) return;
	if (_inlineTextEdit) return;
	if (event.target && event.target.closest && (event.target.closest('.fl-resize-handle') || event.target.closest('[contenteditable="true"]'))) return;
	var stage = el('fl-stage');
	if (!stage) return;
	if (!stage.contains(event.target)) { clearElementSelection(); return; }
	if (!DB.flyer.freeDesign || !DB.flyer.freeDesign.html) { clearElementSelection(); return; }
	var freeRoot = stage.querySelector('.fl-free-root');
	var clicked = event.target && event.target.nodeType === 1 ? event.target : null;
	var clickedLogo = clicked && clicked.closest ? clicked.closest('.fl-free-logo') : null;
	if (clickedLogo && stage.contains(clickedLogo)) {
		event.preventDefault();
		selectLogoElement();
		return;
	}
	if (freeRoot && clicked && clicked !== freeRoot && freeRoot.contains(clicked)) {
		event.preventDefault();
		var targetElement = closestFreeElementWithId(clicked, freeRoot);
		var targetId = freeElementIdOf(targetElement);
		if ((event.shiftKey || event.ctrlKey || event.metaKey) && targetId) {
			toggleFreeElementSelection(targetId);
			return;
		}
		selectFreeElement(targetElement, freeRoot);
	} else if (!(event.shiftKey || event.ctrlKey || event.metaKey)) clearElementSelection();
}
function handleStagePointerDown(event) {
	if (!DB.flyer || !canEditNow() || _aiBusy || _agentRunActive || event.button !== 0) return;
	if (_inlineTextEdit) return;
	if (event.target && event.target.closest && (event.target.closest('#fl-element-bar') || event.target.closest('[contenteditable="true"]'))) return;
	if (event.shiftKey || event.ctrlKey || event.metaKey) return;
	var resizeHandle = event.target && event.target.closest ? event.target.closest('.fl-resize-handle[data-resize-dir]') : null;
	if (resizeHandle) {
		if (_multiSelectionFreeIds.length > 1) return;
		var resizeInfo = freeSelectionInfo();
		var resizeNode = resizeInfo ? selectionDomNode(resizeInfo) : null;
		var resizeMetrics = freeStageDesignMetrics();
		if (!resizeInfo || !resizeInfo.freeElementId || !resizeNode || !resizeMetrics || !resizeMetrics.unitScreenPx) return;
		var existingOverride = currentFreeElementOverride(resizeInfo) || {};
		var currentSize = freeElementCurrentSizeUnits(resizeInfo, resizeNode, resizeMetrics);
		var resizeKeepsAspect = freeElementResizeKeepsAspect(resizeInfo);
		var resizeAspectRatio = resizeKeepsAspect ? freeElementResizeAspectRatio(resizeInfo, resizeNode, resizeMetrics) : 1;
		_stageDragState = {
			kind: 'resize', pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false,
			node: resizeNode, elementId: resizeInfo.freeElementId, dir: resizeHandle.getAttribute('data-resize-dir'),
			baseWidthU: currentSize.widthU, baseHeightU: currentSize.heightU,
			baseOffsetXU: Number(existingOverride.offsetXU) || 0, baseOffsetYU: Number(existingOverride.offsetYU) || 0,
			nextWidthU: currentSize.widthU, nextHeightU: currentSize.heightU,
			nextOffsetXU: Number(existingOverride.offsetXU) || 0, nextOffsetYU: Number(existingOverride.offsetYU) || 0,
			inlineBlock: !!existingOverride.inlineBlock || freeElementNeedsInlineBlock(resizeInfo),
			aspectLocked: resizeKeepsAspect, aspectRatio: resizeAspectRatio,
		};
		event.preventDefault();
		event.stopPropagation();
		return;
	}
	var stage = el('fl-stage');
	if (!stage || !stage.contains(event.target)) return;
	if (!DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return;
	var freeRoot = stage.querySelector('.fl-free-root');
	var clicked = event.target && event.target.nodeType === 1 ? event.target : null;
	var clickedLogo = clicked && clicked.closest ? clicked.closest('.fl-free-logo') : null;
	if (clickedLogo && stage.contains(clickedLogo)) { selectLogoElement(); return; }
	if (!freeRoot || !clicked || clicked === freeRoot || !freeRoot.contains(clicked)) return;
	clicked = closestFreeElementWithId(clicked, freeRoot);
	var clickedId = freeElementIdOf(clicked);
	if (!clickedId) return;
	var wasInMulti = _multiSelectionFreeIds.length > 1 && _multiSelectionFreeIds.indexOf(clickedId) > -1;
	if (!wasInMulti) selectFreeElement(clicked, freeRoot);
	var selectedIds = wasInMulti ? _multiSelectionFreeIds.slice() : [clickedId];
	var dragItems = [];
	selectedIds.forEach(function (elementId) {
		var dragItem = freeElementDragItemForId(elementId, freeRoot);
		if (dragItem) dragItems.push(dragItem);
	});
	if (!dragItems.length) return;
	var primaryItem = dragItems.filter(function (item) { return item.elementId === clickedId; })[0] || dragItems[0];
	if (dragItems.length > 1) {
		_stageDragState = {
			kind: 'group', pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false,
			items: dragItems, elementId: primaryItem.elementId, node: primaryItem.node,
			baseOverride: primaryItem.baseOverride, inlineDisplay: primaryItem.inlineDisplay,
			nextDeltaXU: 0, nextDeltaYU: 0
		};
		return;
	}
	_stageDragState = {
		kind: 'free', pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false,
		node: clicked, elementId: primaryItem.elementId, baseOverride: primaryItem.baseOverride,
		inlineDisplay: primaryItem.inlineDisplay,
		nextXU: primaryItem.baseXU, nextYU: primaryItem.baseYU
	};
}
function handleStagePointerMove(event) {
	var drag = _stageDragState;
	if (!drag || event.pointerId !== drag.pointerId) return;
	var deltaX = event.clientX - drag.startX;
	var deltaY = event.clientY - drag.startY;
	if (!drag.moved) {
		if (Math.abs(deltaX) < STAGE_DRAG_THRESHOLD_PX && Math.abs(deltaY) < STAGE_DRAG_THRESHOLD_PX) return;
		drag.moved = true;
		var stage = el('fl-stage');
		if (stage) stage.classList.add('fl-dragging');
		try { document.body.style.userSelect = 'none'; } catch (e) {}
	}
	event.preventDefault();
	if (drag.kind === 'resize') {
		var resizeMetrics = freeStageDesignMetrics();
		var resizeUnitPx = resizeMetrics ? resizeMetrics.unitScreenPx : 0;
		if (!resizeUnitPx) return;
		var resizeDeltaXU = deltaX / resizeUnitPx;
		var resizeDeltaYU = deltaY / resizeUnitPx;
		var resizeDir = String(drag.dir || '');
		var nextWidthU = drag.baseWidthU;
		var nextHeightU = drag.baseHeightU;
		var nextOffsetXU = drag.baseOffsetXU;
		var nextOffsetYU = drag.baseOffsetYU;
		var hasHorizontalDirection = resizeDir.indexOf('e') > -1 || resizeDir.indexOf('w') > -1;
		var hasVerticalDirection = resizeDir.indexOf('n') > -1 || resizeDir.indexOf('s') > -1;
		if (drag.aspectLocked && drag.aspectRatio) {
			var proposedWidthU = drag.baseWidthU;
			var proposedHeightU = drag.baseHeightU;
			if (resizeDir.indexOf('e') > -1) proposedWidthU = drag.baseWidthU + resizeDeltaXU;
			if (resizeDir.indexOf('w') > -1) proposedWidthU = drag.baseWidthU - resizeDeltaXU;
			if (resizeDir.indexOf('s') > -1) proposedHeightU = drag.baseHeightU + resizeDeltaYU;
			if (resizeDir.indexOf('n') > -1) proposedHeightU = drag.baseHeightU - resizeDeltaYU;
			var fittedSize;
			if (hasHorizontalDirection && hasVerticalDirection) {
				var widthChange = Math.abs(proposedWidthU - drag.baseWidthU);
				var heightChangeAsWidth = Math.abs((proposedHeightU - drag.baseHeightU) * drag.aspectRatio);
				fittedSize = widthChange >= heightChangeAsWidth ? freeAspectSizeFromWidth(proposedWidthU, drag.aspectRatio) : freeAspectSizeFromHeight(proposedHeightU, drag.aspectRatio);
			} else if (hasHorizontalDirection) {
				fittedSize = freeAspectSizeFromWidth(proposedWidthU, drag.aspectRatio);
			} else if (hasVerticalDirection) {
				fittedSize = freeAspectSizeFromHeight(proposedHeightU, drag.aspectRatio);
			} else {
				fittedSize = { widthU: drag.baseWidthU, heightU: drag.baseHeightU };
			}
			nextWidthU = fittedSize.widthU;
			nextHeightU = fittedSize.heightU;
		} else {
			if (resizeDir.indexOf('e') > -1) nextWidthU = clampFreeSizeU(drag.baseWidthU + resizeDeltaXU);
			if (resizeDir.indexOf('w') > -1) nextWidthU = clampFreeSizeU(drag.baseWidthU - resizeDeltaXU);
			if (resizeDir.indexOf('s') > -1) nextHeightU = clampFreeSizeU(drag.baseHeightU + resizeDeltaYU);
			if (resizeDir.indexOf('n') > -1) nextHeightU = clampFreeSizeU(drag.baseHeightU - resizeDeltaYU);
		}
		if (resizeDir.indexOf('w') > -1) nextOffsetXU = clampFreeOffsetU(drag.baseOffsetXU + (drag.baseWidthU - nextWidthU));
		if (resizeDir.indexOf('n') > -1) nextOffsetYU = clampFreeOffsetU(drag.baseOffsetYU + (drag.baseHeightU - nextHeightU));
		drag.nextWidthU = nextWidthU;
		drag.nextHeightU = nextHeightU;
		drag.nextOffsetXU = nextOffsetXU;
		drag.nextOffsetYU = nextOffsetYU;
		drag.lastClientX = event.clientX;
		drag.lastClientY = event.clientY;
		var liveResizeInfo = freeSelectionInfo();
		applyLiveFreeElementResize(drag.node, liveResizeInfo, resizeDir, nextWidthU, nextHeightU, nextOffsetXU, nextOffsetYU, drag.inlineBlock, drag.aspectLocked && drag.aspectRatio > 0);
		return;
	}
	if (drag.kind === 'group') {
		var groupMetrics = freeStageDesignMetrics();
		var groupUnitPx = groupMetrics ? groupMetrics.unitScreenPx : 0;
		if (!groupUnitPx) return;
		var clampedGroupDelta = clampedGroupMoveDelta(drag.items, deltaX / groupUnitPx, deltaY / groupUnitPx);
		drag.nextDeltaXU = clampedGroupDelta.deltaXU;
		drag.nextDeltaYU = clampedGroupDelta.deltaYU;
		drag.lastClientX = event.clientX;
		drag.lastClientY = event.clientY;
		applyLiveGroupPosition(drag.items, drag.nextDeltaXU, drag.nextDeltaYU);
		showElementMoveReadout(drag.nextDeltaXU, drag.nextDeltaYU, event.clientX, event.clientY);
		return;
	}
	if (drag.kind === 'free') {
		var metrics = freeStageDesignMetrics();
		var unitPx = metrics ? metrics.unitScreenPx : 0;
		if (!unitPx) return;
		var baseXU = Number(drag.baseOverride.offsetXU) || 0;
		var baseYU = Number(drag.baseOverride.offsetYU) || 0;
		var nextXU = clampFreeOffsetU(baseXU + deltaX / unitPx);
		var nextYU = clampFreeOffsetU(baseYU + deltaY / unitPx);
		drag.nextXU = nextXU;
		drag.nextYU = nextYU;
		drag.lastClientX = event.clientX;
		drag.lastClientY = event.clientY;
		var liveInfo = freeSelectionInfo();
		applyLiveFreeElementPosition(drag.node, liveInfo, nextXU, nextYU, drag.inlineDisplay);
	}
}
function finishStageDrag(event, cancelled) {
	var drag = _stageDragState;
	if (!drag || (event && event.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
	_stageDragState = null;
	hideElementMoveReadout();
	var stage = el('fl-stage');
	if (stage) stage.classList.remove('fl-dragging');
	try { document.body.style.userSelect = ''; } catch (e) {}
	if (!drag.moved) return;
	_suppressStageClick = true;
	setTimeout(function () { _suppressStageClick = false; }, 80);
	if (cancelled) { renderAll(); return; }
	if (drag.kind === 'group') {
		var groupPatches = {};
		drag.items.forEach(function (item) {
			var nextXU = clampFreeOffsetU(item.baseXU + (drag.nextDeltaXU || 0));
			var nextYU = clampFreeOffsetU(item.baseYU + (drag.nextDeltaYU || 0));
			var patch = { offsetXU: nextXU || '', offsetYU: nextYU || '' };
			if ((nextXU || nextYU) && (item.baseOverride.inlineBlock || item.inlineDisplay)) patch.inlineBlock = true;
			groupPatches[item.elementId] = patch;
		});
		applyFreeOverridePatches(groupPatches);
		renderAll();
		persist();
		scheduleElementMoveReadoutHide(900);
		return;
	}
	var freeInfo = freeSelectionInfo();
	if (!freeInfo) return;
	if (drag.kind === 'resize') {
		var resizePatch = {};
		var finishDir = String(drag.dir || '');
		var resizeLocksAspect = !!(drag.aspectLocked && drag.aspectRatio);
		if (resizeLocksAspect || finishDir.indexOf('e') > -1 || finishDir.indexOf('w') > -1) resizePatch.widthU = drag.nextWidthU;
		if (resizeLocksAspect || finishDir.indexOf('n') > -1 || finishDir.indexOf('s') > -1) resizePatch.heightU = drag.nextHeightU;
		if (Math.abs((drag.nextOffsetXU || 0) - (drag.baseOffsetXU || 0)) > 0.0001) resizePatch.offsetXU = drag.nextOffsetXU || '';
		if (Math.abs((drag.nextOffsetYU || 0) - (drag.baseOffsetYU || 0)) > 0.0001) resizePatch.offsetYU = drag.nextOffsetYU || '';
		if ((resizePatch.offsetXU || resizePatch.offsetYU) && drag.inlineBlock) resizePatch.inlineBlock = true;
		updateFreeElementOverride(resizePatch);
		return;
	}
	var patch = { offsetXU: drag.nextXU || '', offsetYU: drag.nextYU || '' };
	if ((drag.nextXU || drag.nextYU) && (drag.inlineDisplay || freeElementNeedsInlineBlock(freeInfo))) patch.inlineBlock = true;
	updateFreeElementOverride(patch);
}
function handleStagePointerUp(event) { finishStageDrag(event, false); }
function handleStagePointerCancel(event) { finishStageDrag(event, true); }
function updateLogoSpec(patch) {
	if (!canEditNow()) { notify('Read-only mode - the flyer cannot be changed.', 'warning'); return; }
	if (!DB.flyer || !DB.flyer.logo) return;
	var current = Object.assign({}, DB.flyer.logo);
	Object.keys(patch || {}).forEach(function (key) {
		var value = patch[key];
		if (value === undefined || value === null || value === '') return;
		current[key] = value;
	});
	var normalized = normalizeFlyerLogo(current);
	if (!normalized) return;
	DB.flyer.logo = normalized;
	renderAll();
	persist();
}
function resetElementOverride() {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var info = resolveElementSelectionInfo();
	if (!info || !DB.flyer || info.kind !== 'free') return;
	resetFreeElementOverrideValue(info.freeElementId);
	renderAll();
	persist();
}
function elementTargetReference(info) {
	if (info.kind === 'logo') return 'the company logo image layer';
	var excerpt = info.freeExcerpt ? ' "' + truncate(info.freeExcerpt, 50) + '"' : '';
	return 'the selected <' + info.freeTag + '> element' + excerpt + ' (element ID "' + (info.freeElementId || '') + '", selector ' + info.freeSelector + ') inside .fl-free-root';
}
function elementTargetIdLine(info) {
	if (info.kind === 'free') return info.freeElementId ? ' Selected target id: "' + info.freeElementId + '".' : '';
	return ' Selected target id: "' + info.targetId + '".';
}
function buildElementAiInstruction(info, action, styleId) {
	var ref = elementTargetReference(info);
	var idLine = elementTargetIdLine(info);
	if (action === 'bigger') return 'Make ' + ref + ' bigger in the free design: increase its font size by about 15-20% in freeOverrides (or freeCss) for that element ID and keep all other elements, content and layout unchanged. Keep everything inside the frame with no overflow.' + idLine;
	if (action === 'smaller') return 'Make ' + ref + ' smaller in the free design: reduce its font size by about 10-15% in freeOverrides (or freeCss) for that element ID without dropping below readable sizes, and keep all other elements, content and layout unchanged.' + idLine;
	if (action === 'accent') return 'Use the accent colour (var(--accent)) for ' + ref + ' in the free design: set textColor to "accent" in freeOverrides for that element ID or update only that selector in freeCss, and keep all other elements, content and layout unchanged.' + idLine;
	if (action === 'shorter') return 'Rewrite only the text of ' + ref + ' to be about 30% shorter while keeping every fact, number, date and link exact. Update the matching text inside freeHtml, preserve all data-fl-element-id attributes and freeOverrides, and keep the freeCss styling and all other elements unchanged.' + idLine;
	if (action === 'style') {
		var styleLabel = (freePresetById(styleId) || {}).label || styleId;
		var freeStyle = freePresetById(styleId);
		return 'Switch ' + ref + ' to the "' + styleLabel + '" style in the free design: ' + (freeStyle ? freeStyle.guidance : 'apply the chosen style') + '. Set preset to "' + styleId + '" in freeOverrides for that element ID or update only that selector in freeCss, and keep all content, other elements and layout unchanged.' + idLine;
	}
	if (action === 'reset-ai') return 'Reset ' + ref + ' to your default AI design in the free design: remove its override from freeOverrides and restore its natural AI-chosen styling in freeCss while keeping the content, other elements, IDs and layout unchanged.' + idLine;
	return 'Improve ' + ref + ' without changing the rest of the flyer.' + idLine;
}
function sendElementQuickAction(action, styleId) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return; }
	var info = resolveElementSelectionInfo();
	if (!info) { clearElementSelection(); return; }
	if (action === 'style') {
		if (info.kind === 'free') updateFreeElementOverride({ preset: styleId || '' });
		return;
	}
	if (action !== 'shorter') { performDirectElementAction(action); return; }
	if (_aiBusy) { notify('The AI is still designing — wait a moment.', 'info'); return; }
	var instruction = buildElementAiInstruction(info, action, styleId || '');
	_elementSelection = null;
	_multiSelectionFreeIds = [];
	renderElementBar();
	sendChatMessage(instruction);
}
function copyElementIdToClipboard() {
	var info = resolveElementSelectionInfo();
	if (!info) return;
	var elementId = info.kind === 'free' ? info.freeElementId : info.targetId;
	if (!elementId) return;
	copyText(elementId, 'Element ID copied: ' + elementId);
}
function setFreeAnchorHrefInHtml(elementId, href) {
	if (!DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html || !elementId) return false;
	var detachedRoot = document.createElement('div');
	detachedRoot.innerHTML = sanitizeFreeHtml(DB.flyer.freeDesign.html);
	var anchorNode = detachedRoot.querySelector('[data-fl-element-id="' + elementId + '"]');
	if (!anchorNode || String(anchorNode.tagName || '').toLowerCase() !== 'a') return false;
	var cleanHref = sanitizeFreeHref(href || '');
	if (cleanHref) {
		anchorNode.setAttribute('href', cleanHref);
		anchorNode.setAttribute('target', '_blank');
		anchorNode.setAttribute('rel', 'noopener');
	} else {
		anchorNode.removeAttribute('href');
		anchorNode.removeAttribute('target');
		anchorNode.removeAttribute('rel');
	}
	DB.flyer.freeDesign.html = sanitizeFreeHtml(detachedRoot.innerHTML);
	var overrides = normalizeFreeOverrides(DB.flyer.freeOverrides || {}, DB.flyer);
	if (overrides[elementId]) {
		var existingOverride = Object.assign({}, overrides[elementId]);
		delete existingOverride.url;
		if (Object.keys(existingOverride).length) overrides[elementId] = existingOverride;
		else delete overrides[elementId];
		if (Object.keys(overrides).length) DB.flyer.freeOverrides = overrides;
		else delete DB.flyer.freeOverrides;
	}
	return true;
}
function setSelectedElementUrl(rawValue) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return false; }
	var info = resolveElementSelectionInfo();
	if (!info || !DB.flyer || info.kind !== 'free') return false;
	var raw = String(rawValue === undefined || rawValue === null ? '' : rawValue).trim();
	var normalized = raw ? normalizeElementLinkUrl(raw) : '';
	if (raw && !normalized) {
		notify('Enter a full link like https://example.com (mailto: and tel: also work).', 'warning');
		return false;
	}
	if (info.freeTag === 'a') {
		if (!setFreeAnchorHrefInHtml(info.freeElementId, normalized)) return false;
		renderAll();
		persist();
		notify(normalized ? 'Link URL saved for this a element.' : 'Link URL removed.', normalized ? 'success' : 'info');
		return true;
	}
	if ((info.linkUrl || '') === normalized) return true;
	updateFreeElementOverride({ url: normalized || '' });
	notify(normalized ? 'Link URL saved for this element.' : 'Link URL removed.', normalized ? 'success' : 'info');
	return true;
}
function setSelectedImageUrl(rawValue) {
	if (!canEditNow()) { notify('Read-only mode — the flyer cannot be changed.', 'warning'); return false; }
	var info = freeSelectionInfo();
	if (!info || info.kind !== 'free' || !info.isImageElement || !DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return false;
	var raw = String(rawValue === undefined || rawValue === null ? '' : rawValue).trim();
	var normalized = raw ? safeImageUrl(raw) : '';
	if (raw && !normalized) {
		notify('Enter a full image URL like https://example.com/photo.jpg.', 'warning');
		return false;
	}
	var detachedRoot = document.createElement('div');
	detachedRoot.innerHTML = sanitizeFreeHtml(DB.flyer.freeDesign.html);
	var imageNode = detachedRoot.querySelector('[data-fl-element-id="' + info.freeElementId + '"]');
	if (!imageNode || String(imageNode.tagName || '').toLowerCase() !== 'img') return false;
	if (normalized) {
		imageNode.setAttribute('src', normalized);
		imageNode.removeAttribute('data-fl-image-area');
	} else {
		imageNode.removeAttribute('src');
		imageNode.setAttribute('data-fl-image-area', 'true');
		if (!imageNode.getAttribute('alt')) imageNode.setAttribute('alt', cleanText(info.freeExcerpt || '', 100) || 'Image area');
	}
	var nextHtml = sanitizeFreeHtml(detachedRoot.innerHTML);
	if (!nextHtml) return false;
	DB.flyer.freeDesign.html = nextHtml;
	renderAll();
	persist();
	notify(normalized ? 'Image URL saved.' : 'Image URL removed - this is now an image area.', normalized ? 'success' : 'info');
	if (normalized && /^https?:\/\//i.test(normalized)) {
		resolveImageDataUrlDetailed(normalized, function (resolution) {
			if (resolution && resolution.dataUrl) return;
			if (!DB.flyer || !DB.flyer.freeDesign || String(DB.flyer.freeDesign.html || '').indexOf(normalized) === -1) return;
			notify('Image URL saved, but PDF/PNG export cannot embed it yet: ' + imageFetchFailureText(resolution && resolution.error, resolution && resolution.detail, normalized) + '.', 'warning');
		});
	}
	return true;
}
function addImageAreaToDesign() {
	if (!canEditNow()) { notify('Read-only mode - the flyer cannot be changed.', 'warning'); return false; }
	if (!DB.flyer || !DB.flyer.freeDesign || !DB.flyer.freeDesign.html) return false;
	var detachedRoot = document.createElement('div');
	detachedRoot.innerHTML = sanitizeFreeHtml(DB.flyer.freeDesign.html);
	var usedIds = freeElementIdsFromHtml(detachedRoot.innerHTML);
	var nextNumber = 1;
	while (usedIds['fl-el-' + nextNumber]) nextNumber++;
	var elementId = 'fl-el-' + nextNumber;
	detachedRoot.innerHTML += '<img data-fl-element-id="' + elementId + '" data-fl-image-area="true" alt="Image area" class="fl-added-image-area" style="position:absolute;left:calc(var(--u) * 16);top:calc(var(--u) * 26);width:calc(var(--u) * 68);height:calc(var(--u) * 38);object-fit:cover;border-radius:calc(var(--u) * 2);">';
	var nextHtml = sanitizeFreeHtml(detachedRoot.innerHTML);
	if (!nextHtml) return false;
	DB.flyer.freeDesign.html = nextHtml;
	_elementSelection = null;
	_multiSelectionFreeIds = [];
	renderAll();
	selectElementFromList('free', elementId);
	persist();
	notify('Image area added - paste its image URL in the inspector.', 'success');
	return true;
}
function handleElementBarClick(event) {
	var actionButton = event.target.closest ? event.target.closest('[data-el-act]') : null;
	if (actionButton) {
		event.preventDefault();
		var act = actionButton.getAttribute('data-el-act');
		if (act === 'close') { clearElementSelection(); return; }
		if (act === 'toggle-hidden') { toggleSelectedElementHidden(); return; }
		if (act === 'delete') { deleteSelectedElement(); return; }
		if (act === 'duplicate') { duplicateSelectedElements(); return; }
		if (act === 'reset-override') { resetElementOverride(); return; }
		if (act === 'copy-id') { copyElementIdToClipboard(); return; }
		if (act === 'direct') { performDirectElementAction(actionButton.getAttribute('data-el-direct')); return; }
		if (act === 'edit-text') { startInlineTextEditForSelection(); return; }
		if (act === 'nudge') { nudgeSelectedFreeElementByDirection(actionButton.getAttribute('data-el-nudge')); return; }
		if (act === 'reset-move') { resetSelectedFreeElementPosition(); return; }
		if (act === 'ai') { sendElementQuickAction(actionButton.getAttribute('data-el-ai'), ''); return; }
	}
	var freeSizeButton = event.target.closest ? event.target.closest('[data-el-free-size]') : null;
	if (freeSizeButton) {
		event.preventDefault();
		var freeSizeAction = freeSizeButton.getAttribute('data-el-free-size');
		if (freeSizeAction === 'smaller') changeFreeElementFontSize(0.86);
		else if (freeSizeAction === 'bigger') changeFreeElementFontSize(1.18);
		else if (freeSizeAction === 'reset') updateFreeElementOverride({ fontSizeU: '' });
		return;
	}
	var resizeButton = event.target.closest ? event.target.closest('[data-el-resize]') : null;
	if (resizeButton) {
		event.preventDefault();
		var resizeAction = resizeButton.getAttribute('data-el-resize');
		if (resizeAction === 'width-smaller') resizeSelectedFreeElementBy(-2, 0);
		else if (resizeAction === 'width-bigger') resizeSelectedFreeElementBy(2, 0);
		else if (resizeAction === 'height-smaller') resizeSelectedFreeElementBy(0, -2);
		else if (resizeAction === 'height-bigger') resizeSelectedFreeElementBy(0, 2);
		else if (resizeAction === 'reset-size') updateFreeElementOverride({ widthU: '', heightU: '' });
		return;
	}
	var colorResetButton = event.target.closest ? event.target.closest('[data-el-color-reset]') : null;
	if (colorResetButton) {
		event.preventDefault();
		updateFreeElementOverride({ textColor: '' });
		return;
	}
	var layerButton = event.target.closest ? event.target.closest('[data-el-layer]') : null;
	if (layerButton) {
		event.preventDefault();
		moveSelectedFreeElementLayer(layerButton.getAttribute('data-el-layer'));
		return;
	}
	var logoSizeButton = event.target.closest ? event.target.closest('[data-el-logo-size]') : null;
	if (logoSizeButton) {
		event.preventDefault();
		updateLogoSpec({ size: logoSizeButton.getAttribute('data-el-logo-size') });
		return;
	}
	var logoPlacementButton = event.target.closest ? event.target.closest('[data-el-logo-placement]') : null;
	if (logoPlacementButton) {
		event.preventDefault();
		updateLogoSpec({ placement: logoPlacementButton.getAttribute('data-el-logo-placement') });
		return;
	}
	var logoAlignButton = event.target.closest ? event.target.closest('[data-el-logo-align]') : null;
	if (logoAlignButton) {
		event.preventDefault();
		updateLogoSpec({ align: logoAlignButton.getAttribute('data-el-logo-align') });
		return;
	}
	var alignButton = event.target.closest ? event.target.closest('[data-el-align]') : null;
	if (alignButton) {
		event.preventDefault();
		var alignValue = alignButton.getAttribute('data-el-align');
		var alignPatch = { align: alignValue === 'auto' ? '' : alignValue };
		updateFreeElementOverride(alignPatch);
		return;
	}
	var colorButton = event.target.closest ? event.target.closest('[data-el-color]') : null;
	if (colorButton) {
		event.preventDefault();
		var colorValue = colorButton.getAttribute('data-el-color');
		var colorPatch = { textColor: colorValue === 'auto' ? '' : colorValue };
		updateFreeElementOverride(colorPatch);
		return;
	}
}
function handleElementBarChange(event) {
	var target = event.target;
	if (!target || !target.id) return;
	if (target.id === 'fl-el-url-input') {
		if (!setSelectedElementUrl(target.value)) {
			var selectedForUrl = resolveElementSelectionInfo();
			target.value = selectedForUrl && selectedForUrl.linkUrl ? selectedForUrl.linkUrl : '';
		}
		return;
	}
	if (target.id === 'fl-el-image-url-input') {
		if (!setSelectedImageUrl(target.value)) {
			var selectedForImageUrl = resolveElementSelectionInfo();
			target.value = selectedForImageUrl && selectedForImageUrl.imageUrl ? selectedForImageUrl.imageUrl : '';
		}
		return;
	}
	if (target.id === 'fl-el-free-preset') { updateFreeElementOverride({ preset: target.value || '' }); return; }
	if (target.id === 'fl-el-ov-color-custom') {
		var colorInfo = resolveElementSelectionInfo();
		if (colorInfo && colorInfo.kind === 'free') updateFreeElementOverride({ textColor: target.value || '' });
		return;
	}
	if (target.id === 'fl-el-text-color-input') {
		var pickedColor = normalizeHex(target.value);
		if (pickedColor) updateFreeElementOverride({ textColor: pickedColor });
		return;
	}
	if (target.id === 'fl-el-text-color-hex') {
		var rawColorValue = String(target.value || '').trim();
		if (!rawColorValue) { updateFreeElementOverride({ textColor: '' }); return; }
		var parsedColorValue = normalizeHex(rawColorValue);
		if (!parsedColorValue) {
			notify('Enter a HEX color like #2563EB.', 'warning');
			renderElementBar();
			return;
		}
		updateFreeElementOverride({ textColor: parsedColorValue });
		return;
	}
	if (target.id === 'fl-el-font-size-input') {
		var rawFontSize = String(target.value || '').trim();
		if (!rawFontSize) { updateFreeElementOverride({ fontSizeU: '' }); return; }
		var parsedFontSize = Number(rawFontSize);
		if (!isFinite(parsedFontSize) || parsedFontSize <= 0) { renderElementBar(); return; }
		updateFreeElementOverride({ fontSizeU: clampFreeFontSizeU(parsedFontSize) });
		return;
	}
	if (target.id === 'fl-el-ignore-aspect') {
		updateFreeElementOverride({ ignoreAspectRatio: target.checked ? true : '' });
		return;
	}
	if (target.id === 'fl-el-width-input' || target.id === 'fl-el-height-input') {
		var rawSizeValue = String(target.value || '').trim();
		var sizeKey = target.id === 'fl-el-width-input' ? 'widthU' : 'heightU';
		if (!rawSizeValue) { var clearSizePatch = {}; clearSizePatch[sizeKey] = ''; updateFreeElementOverride(clearSizePatch); return; }
		var parsedSizeValue = Number(rawSizeValue);
		if (!isFinite(parsedSizeValue) || parsedSizeValue <= 0) { renderElementBar(); return; }
		var sizePatch = {};
		var currentSelectedInfo = freeSelectionInfo();
		if (freeElementResizeKeepsAspect(currentSelectedInfo)) {
			var selectedNode = currentSelectedInfo.node || selectionDomNode(currentSelectedInfo);
			var selectedMetrics = freeStageDesignMetrics();
			var selectedAspectRatio = freeElementResizeAspectRatio(currentSelectedInfo, selectedNode, selectedMetrics);
			var fittedSize = sizeKey === 'widthU' ? freeAspectSizeFromWidth(parsedSizeValue, selectedAspectRatio) : freeAspectSizeFromHeight(parsedSizeValue, selectedAspectRatio);
			sizePatch.widthU = fittedSize.widthU;
			sizePatch.heightU = fittedSize.heightU;
		} else {
			sizePatch[sizeKey] = clampFreeSizeU(parsedSizeValue);
		}
		updateFreeElementOverride(sizePatch);
		return;
	}
	if (target.id === 'fl-el-offset-x-input' || target.id === 'fl-el-offset-y-input') {
		var xField = el('fl-el-offset-x-input');
		var yField = el('fl-el-offset-y-input');
		setSelectedFreeElementOffsetInputs(xField ? xField.value : 0, yField ? yField.value : 0);
		return;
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
	_previewSideMajorTab = 'design';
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
	_previewSideMajorTab = 'design';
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
		if (flyer.palette) metaParts.push(paletteName(flyer.palette));
		if (flyer.accent) metaParts.push(flyer.accent);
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
		houseStyle: { palette: style.palette || '', accent: style.accent || '' }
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
	var paletteSelect = el('fl-mem-style-palette');
	var accentInput = el('fl-mem-style-accent');
	draft.houseStyle = {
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
		_sharedPhotoDeleteId = '';
		renderSharedWorkspaceModal();
		return;
	}
	if (act === 'folder-refresh') {
		captureSharedMemoryDraft();
		_sharedScope.memoryStatus = '';
		_sharedPhotoDeleteId = '';
		_sharedMemoryDraft = null;
		loadSharedScopeWorkspace();
		renderSharedWorkspaceModal();
		return;
	}
	if (act === 'folder-upload') { uploadImageToLibrary(); return; }
	if (act === 'folder-pick-photo') { _sharedPhotoDeleteId = ''; pickSharedPhoto(target.getAttribute('data-image-id')); return; }
	if (act === 'folder-delete-photo') {
		if (!canEditNow() || _sharedPhotoDeleteBusy) return;
		var deleteCandidateId = target.getAttribute('data-image-id') || '';
		if (!deleteCandidateId) return;
		_sharedPhotoDeleteId = deleteCandidateId;
		renderSharedWorkspaceModal();
		return;
	}
	if (act === 'folder-delete-photo-cancel') {
		_sharedPhotoDeleteId = '';
		renderSharedWorkspaceModal();
		return;
	}
	if (act === 'folder-delete-photo-confirm') {
		if (_sharedPhotoDeleteBusy) return;
		var confirmedPhotoId = target.getAttribute('data-image-id') || _sharedPhotoDeleteId;
		_sharedPhotoDeleteId = '';
		removeSharedPhoto(confirmedPhotoId);
		return;
	}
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
	_sharedPhotoDeleteId = '';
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

function forgetLocalSavedPhotoByUrl(imageUrl, imageId) {
	var before = DB.savedImages || [];
	var kept = before.filter(function (item) {
		if (!item) return false;
		return item.url !== imageUrl && item.id !== imageId;
	});
	if (kept.length === before.length) return false;
	DB.savedImages = normalizeSavedImages(kept);
	return true;
}
function removeSharedPhoto(imageId, callback) {
	if (!canEditNow()) { notify('Read-only mode - photos cannot be removed.', 'warning'); if (callback) callback(false); return; }
	if (_sharedPhotoDeleteBusy) { if (callback) callback(false); return; }
	var images = sharedScopeImages();
	var chosen = null;
	for (var i = 0; i < images.length; i++) if (images[i].id === imageId) { chosen = images[i]; break; }
	if (!chosen) { notify('That photo is no longer in the list.', 'info'); if (callback) callback(false); return; }
	var photoUrl = chosen.url;
	var sharedPhoto = null;
	(_sharedScope.media || []).forEach(function (item) {
		if (!sharedPhoto && item && (item.id === imageId || item.url === photoUrl)) sharedPhoto = item;
	});
	function finish(success, removedShared) {
		_sharedPhotoDeleteBusy = false;
		_sharedPhotoDeleteId = '';
		renderSharedScopeIndicator();
		refreshSharedWorkspaceModal();
		if (success) notify(removedShared ? 'Photo removed from shared ' + shareScopeParam() + ' photos.' : 'Photo removed from this record.', 'success');
		if (callback) callback(success);
	}
	_sharedPhotoDeleteId = '';
	_sharedPhotoDeleteBusy = true;
	renderSharedWorkspaceModal();
	if (sharedPhoto && sharedScopeActive()) {
		updateSharedScopeDocument(function (currentData) {
			var remainingMedia = (currentData.media || []).filter(function (item) {
				return !(item && (item.url === photoUrl || (sharedPhoto.id && item.id === sharedPhoto.id)));
			});
			return { schema: SHARED_SCOPE_SCHEMA, memory: currentData.memory, media: remainingMedia };
		}, function (err, result) {
			if (err) {
				_sharedScope.errors.media = sharedScopeErrorText(err);
				finish(false, false);
				notify('Could not remove photo: ' + sharedScopeErrorText(err), 'error');
				return;
			}
			_sharedScope.errors.media = '';
			_sharedScope.media = result && result.data ? result.data.media : [];
			var removedLocalCopy = forgetLocalSavedPhotoByUrl(photoUrl, imageId);
			if (removedLocalCopy) persist();
			finish(true, true);
		});
		return;
	}
	var removedLocalOnly = forgetLocalSavedPhotoByUrl(photoUrl, imageId);
	if (removedLocalOnly) persist();
	if (!removedLocalOnly) {
		finish(false, false);
		notify('Photo was not found in the saved list.', 'info');
		return;
	}
	finish(true, false);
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
	var pendingPhotoUrl = _pendingImage.url;
	resolveImageDataUrlDetailed(pendingPhotoUrl, function (resolution) {
		if (!resolution || resolution.dataUrl) return;
		if (!_pendingImage || _pendingImage.url !== pendingPhotoUrl) return;
		notify('Photo attached by URL, but PDF/PNG export cannot embed it yet: ' + imageFetchFailureText(resolution.error, resolution.detail, resolution.url || pendingPhotoUrl) + '.', 'warning');
	});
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
	_previewZoomMode = 'fit';
	_previewZoomScale = 1;
	renderAll();
	persist();
}
function startNewFlyer() {
	if (leftPanelWorkInProgress()) { notify('The AI is still designing - wait a moment.', 'info'); return; }
	if (!canEditNow()) { notify('Read-only mode - the flyer cannot be changed.', 'warning'); return; }
	if (!DB.flyer && !CHAT.messages.length) { notify('Nothing to reset - describe a new flyer to start.', 'info'); return; }
	confirmDialog('Start a new flyer?', 'Chat and canvas are cleared. The current document stays in automatic versions.', 'Start new flyer', function () {
		recordAutoVersionIfChanged();
		syncActiveAlternative();
		if (_activeSessionId) saveCurrentSession();
		var keepFormat = DB.format;
		var keepPalette = DB.paletteChoice;
		CHAT.messages = [];
		DB.activeAlternativeId = '';
		var freshPage = defaultPageRecord(keepFormat, 'Page 1', keepPalette);
		DB.pages = [freshPage];
		DB.activePageId = freshPage.id;
		DB.activeSessionId = '';
		DB.pageChatSessionIds = {};
		_pageChatMessageCache = {};
		DB.chatCache = { sessionId: '', messages: [] };
		_activeSessionId = '';
		_pendingImage = null;
		_elementSelection = null;
		_multiSelectionFreeIds = [];
		_captionEditing = false;
		resetDesignUndoHistory();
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
	if (leftPanelWorkInProgress()) return;
	openSharedWorkspaceModal('photos');
}
function clearPendingImage() {
	if (leftPanelWorkInProgress() || !canEditNow()) return;
	_pendingImage = null;
	renderAttachCard();
	resetChatPlaceholder();
}
function fillChatInput(text, statusHint) {
	var input = el('fl-chat-input');
	if (leftPanelWorkInProgress() || !canEditNow() || !input || input.disabled) return;
	input.value = String(text || '');
	try { input.focus(); input.setSelectionRange(input.value.length, input.value.length); } catch (e) {}
	input.scrollTop = input.scrollHeight;
	var status = el('fl-chat-status');
	if (status && statusHint) status.textContent = statusHint;
}
function submitChatInput() {
	if (leftPanelWorkInProgress() || !canEditNow()) return;
	var input = el('fl-chat-input');
	if (!input) return;
	var text = input.value.trim();
	if (!text) { notify('Describe the flyer first.', 'info'); return; }
	input.value = '';
	sendChatMessage(text);
}
function openCaptionEditor() {
	if (!DB.flyer) { notify('Design a flyer first.', 'info'); return; }
	if (!canEditNow()) { notify('Read-only mode - the post message cannot be changed.', 'warning'); return; }
	_captionEditing = true;
	var textarea = el('fl-caption-text');
	if (textarea) textarea.value = DB.flyer.caption || '';
	var hashtagsInput = el('fl-caption-hashtags');
	if (hashtagsInput) hashtagsInput.value = (DB.flyer.hashtags || []).join(' ');
	var card = el('fl-caption-card');
	if (card) card.open = true;
	renderCaption();
	if (textarea) {
		try {
			textarea.focus();
			textarea.setSelectionRange(textarea.value.length, textarea.value.length);
		} catch (e) {}
	}
}
function cancelCaptionEditor() {
	_captionEditing = false;
	renderCaption();
}
function saveCaptionEditor() {
	if (!DB.flyer) { notify('Design a flyer first.', 'info'); return; }
	if (!canEditNow()) { notify('Read-only mode - the post message cannot be changed.', 'warning'); return; }
	var textarea = el('fl-caption-text');
	var hashtagsInput = el('fl-caption-hashtags');
	DB.flyer.caption = cleanMultilineText(textarea ? textarea.value : '', 600);
	DB.flyer.hashtags = normalizeHashtags(hashtagsInput ? hashtagsInput.value : '');
	_captionEditing = false;
	renderAll();
	persist();
	notify('Post message updated.', 'success');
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
			trigger.addEventListener('click', function (event) { if (config.id === 'fl-actions-picker' && event.stopPropagation) event.stopPropagation(); toggleDesignMenu(config); });
			trigger.addEventListener('keydown', function (event) {
				if (event.key !== 'ArrowDown') return;
				var menuNode = el(config.menuId);
				if (menuNode && menuNode.hidden) { event.preventDefault(); toggleDesignMenu(config); }
			});
		}
		if (menu) menu.addEventListener('keydown', function (event) { handleDesignMenuKeydown(config, event); });
	});
	var exportMenu = el('fl-export-menu');
	if (exportMenu) exportMenu.addEventListener('click', function (event) {
		var item = event.target.closest ? event.target.closest('button[role="menuitem"]') : null;
		if (item) setDesignMenuOpen(designMenuById('fl-export-picker'), false);
	}, true);
	var actionsMenu = el('fl-actions-menu');
	if (actionsMenu) actionsMenu.addEventListener('click', function (event) {
		var item = event.target.closest ? event.target.closest('button[role="menuitem"]') : null;
		if (item) setDesignMenuOpen(designMenuById('fl-actions-picker'), false);
	}, true);
	var directionSelect = el('fl-design-direction');
	if (directionSelect) directionSelect.addEventListener('change', function () { setActivePageDesignDirection(directionSelect.value); });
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
		if (starter) fillChatInput(starter.text, 'Example placed in the chat box. Edit it, then press the play button.');
	});
	var messages = el('fl-chat-messages');
	if (messages) messages.addEventListener('click', function (event) {
		var retryButton = event.target.closest ? event.target.closest('[data-chat-act="rerun-latest"]') : null;
		if (retryButton) { event.preventDefault(); rerunLatestPrompt(); return; }
		var confirmScopeButton = event.target.closest ? event.target.closest('[data-chat-act="confirm-scope-edit"]') : null;
		if (confirmScopeButton) { event.preventDefault(); confirmScopeEdit(confirmScopeButton.getAttribute('data-scope-id')); return; }
		var cancelScopeButton = event.target.closest ? event.target.closest('[data-chat-act="cancel-scope-edit"]') : null;
		if (cancelScopeButton) { event.preventDefault(); cancelScopeEdit(cancelScopeButton.getAttribute('data-scope-id')); return; }
		var chip = event.target.closest ? event.target.closest('[data-suggest]') : null;
		if (chip) fillChatInput(chip.getAttribute('data-suggest'), 'Instruction placed in the chat box. Edit it, then press the play button.');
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
	var undoButton = el('btn-undo');
	if (undoButton) undoButton.addEventListener('click', undoDesignChange);
	var redoButton = el('btn-redo');
	if (redoButton) redoButton.addEventListener('click', redoDesignChange);
	var importPageButton = el('btn-import-page');
	if (importPageButton) importPageButton.addEventListener('click', openWebPageImportModal);
	var openSharedBtn = el('btn-open-shared');
	if (openSharedBtn) openSharedBtn.addEventListener('click', function () {
		setDesignMenuOpen(designMenuById('fl-actions-picker'), false);
		openSharedWorkspaceModal('photos');
	});
	var openBriefBtn = el('btn-open-brief');
	if (openBriefBtn) openBriefBtn.addEventListener('click', function () {
		setDesignMenuOpen(designMenuById('fl-actions-picker'), false);
		openBriefModal();
	});
	var openVersionsBtn = el('btn-open-history');
	if (openVersionsBtn) openVersionsBtn.addEventListener('click', function () {
		setDesignMenuOpen(designMenuById('fl-actions-picker'), false);
		openDesignsModal('versions');
	});
	var openAlternativesBtn = el('btn-open-alternatives');
	if (openAlternativesBtn) openAlternativesBtn.addEventListener('click', function () {
		setDesignMenuOpen(designMenuById('fl-actions-picker'), false);
		openDesignsModal('alternatives');
	});
	var fitBtn = el('btn-fit-format');
	if (fitBtn) fitBtn.addEventListener('click', fitCurrentFlyerToFormat);
	var exportPdfBtn = el('btn-export-pdf');
	if (exportPdfBtn) exportPdfBtn.addEventListener('click', exportPdf);
	var exportPdfLinkBtn = el('btn-export-pdf-link');
	if (exportPdfLinkBtn) exportPdfLinkBtn.addEventListener('click', exportPdfOnlineLink);
	var exportPngBtn = el('btn-export-png');
	if (exportPngBtn) exportPngBtn.addEventListener('click', exportPng);
	var downloadHtmlBtn = el('btn-download-html');
	if (downloadHtmlBtn) downloadHtmlBtn.addEventListener('click', downloadHtmlFile);
	var copyHtmlBtn = el('btn-copy-html');
	if (copyHtmlBtn) copyHtmlBtn.addEventListener('click', copyHtmlToClipboard);
	var copyEmbedHtmlBtn = el('btn-copy-embed-html');
	if (copyEmbedHtmlBtn) copyEmbedHtmlBtn.addEventListener('click', copyEmbedHtmlToClipboard);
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
			if (event.target && event.target.closest && event.target.closest('#fl-element-bar')) { handleElementBarClick(event); return; }
			var majorTabButton = event.target.closest ? event.target.closest('[data-side-major-tab]') : null;
			if (majorTabButton) {
				selectPreviewSideMajorTab(majorTabButton.getAttribute('data-side-major-tab'));
				return;
			}
			var eyeButton = event.target.closest ? event.target.closest('[data-element-eye-kind]') : null;
			if (eyeButton) {
				event.preventDefault();
				event.stopPropagation();
				toggleElementHiddenById(eyeButton.getAttribute('data-element-eye-kind'), eyeButton.getAttribute('data-element-eye-id'));
				return;
			}
			var elementRowButton = event.target.closest ? event.target.closest('[data-element-list-key]') : null;
			if (elementRowButton) {
				var toggleMultiSelection = !!(event.shiftKey || event.ctrlKey || event.metaKey);
				selectElementFromList(elementRowButton.getAttribute('data-element-list-kind'), elementRowButton.getAttribute('data-element-list-id'), toggleMultiSelection);
				return;
			}
			var tabButton = event.target.closest ? event.target.closest('[data-side-tab]') : null;
			if (tabButton) {
				selectPreviewSideTab(tabButton.getAttribute('data-side-tab'));
				return;
			}
			var captionButton = event.target.closest ? event.target.closest('[data-caption-act]') : null;
			if (captionButton) {
				var captionAction = captionButton.getAttribute('data-caption-act');
				if (captionAction === 'edit') openCaptionEditor();
				else if (captionAction === 'cancel') cancelCaptionEditor();
				else if (captionAction === 'save') saveCaptionEditor();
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
			else if (sideAction === 'clear-element-filters') clearElementListFilters();
			else if (sideAction === 'add-image-area') addImageAreaToDesign();
		});
		previewSide.addEventListener('input', function (event) {
			var field = event.target;
			if (!field || !field.id) return;
			if (field.id === 'fl-library-query') _imageLibrary.query = field.value;
			else if (field.id === 'fl-library-url') _imageLibrary.urlDraft = field.value;
		});
		previewSide.addEventListener('change', function (event) {
			var field = event.target;
			if (field && field.closest && field.closest('#fl-element-bar')) { handleElementBarChange(event); return; }
			if (field && field.id === 'fl-element-type-filter') { _elementListTypeFilter = field.value || 'all'; renderPreviewSide(); return; }
			if (field && field.id === 'fl-element-group-filter') { _elementListGroupFilter = field.value || 'all'; renderPreviewSide(); return; }
			if (field && field.id === 'fl-library-source') _imageLibrary.source = field.value === 'openverse' ? 'openverse' : 'commons';
		});
		previewSide.addEventListener('keydown', function (event) {
			if (event.key !== 'Enter' || !event.target || !event.target.id) return;
			if (event.target.id === 'fl-library-query') { event.preventDefault(); imageLibrarySearch(); }
			else if (event.target.id === 'fl-library-url') { event.preventDefault(); useLibraryImageUrl(); }
			else if (event.target.id === 'fl-el-url-input') { event.preventDefault(); if (event.target.blur) event.target.blur(); }
			else if (event.target.id === 'fl-el-image-url-input') { event.preventDefault(); if (event.target.blur) event.target.blur(); }
		});
	}
	var pagesBar = el('fl-pages-bar');
	if (pagesBar) pagesBar.addEventListener('click', handlePagesBarClick);
	var stageWrap = el('fl-stage-wrap');
	if (stageWrap) {
		stageWrap.addEventListener('click', function (event) {
			if (event.target === stageWrap) return;
			if (event.target && event.target.closest && event.target.closest('#fl-element-bar')) { handleElementBarClick(event); return; }
			handleStageClick(event);
		});
		stageWrap.addEventListener('change', function (event) {
			if (event.target && event.target.closest && event.target.closest('#fl-element-bar')) handleElementBarChange(event);
		});
		stageWrap.addEventListener('pointerdown', handleStagePointerDown);
		stageWrap.addEventListener('dblclick', handleStageDoubleClick);
		stageWrap.addEventListener('scroll', function () { refreshStagePickBox(); }, { passive: true });
	}
	var zoomControls = el('fl-zoom-controls');
	if (zoomControls) {
		zoomControls.addEventListener('click', function (event) {
			var button = event.target && event.target.closest ? event.target.closest('button') : null;
			if (!button || !zoomControls.contains(button)) return;
			if (button.id === 'btn-zoom-in') zoomPreviewBy(PREVIEW_ZOOM_STEP);
			else if (button.id === 'btn-zoom-out') zoomPreviewBy(1 / PREVIEW_ZOOM_STEP);
			else if (button.id === 'btn-zoom-fit') resetPreviewZoomFit();
		});
	}
	window.addEventListener('pointermove', handleStagePointerMove);
	window.addEventListener('pointerup', handleStagePointerUp);
	window.addEventListener('pointercancel', handleStagePointerCancel);
	document.addEventListener('keyup', handleElementArrowKeyup);
	window.addEventListener('blur', finalizeKeyboardNudge);
	document.addEventListener('keydown', function (event) {
		if (event.key === 'Escape' && _inlineTextEdit) { event.preventDefault(); cancelInlineTextEdit(); return; }
		if (handleUndoRedoKeyboardShortcut(event)) return;
		if (handleElementArrowKeydown(event)) return;
		if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && String(event.key || '').toLowerCase() === 'd' && !isTextEntryTarget(event.target) && !hasOpenOverlayOrMenu()) {
			if (selectedFreeElementIds().length) { event.preventDefault(); duplicateSelectedElements(); return; }
		}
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
		var openActionsMenu = el('fl-actions-menu');
		if (openActionsMenu && !openActionsMenu.hidden) positionActionsMenuWithinViewport();
		var openPaletteMenu = el('fl-palette-menu');
		if (openPaletteMenu && !openPaletteMenu.hidden) positionPaletteMenuWithinViewport();
		if (resizeTimer) clearTimeout(resizeTimer);
		resizeTimer = setTimeout(function () { scalePreview(); }, 80);
	});
	window.addEventListener('scroll', function () {
		var openActionsMenu = el('fl-actions-menu');
		if (openActionsMenu && !openActionsMenu.hidden) setDesignMenuOpen(designMenuById('fl-actions-picker'), false);
	}, true);
}

/* ══ Boot ══ */
tool.onReady(function (val) {
	var badge = el('build-badge');
	if (badge) badge.textContent = 'tool build ' + TOOL_BUILD;
	injectFlyerCss();

	DB = normalizeDB(val);
	_activeSessionId = sessionIdForPage(DB.activePageId);
	DB.activeSessionId = _activeSessionId;
	CHAT.messages = chatMessagesForPage(DB.activePageId);
	repairInterruptedAgentPlans();
	resetDesignUndoHistory();

	tool.declareOutput({
		type: 'object',
		description: 'AI Flyer Builder - multi-page document with per-page flyers and target formats, automatic versions, alternatives and chat session link',
		properties: {
			version: { type: 'number' },
			activePageId: { type: 'string' },
			pages: { type: 'array' },
			savedVersions: { type: 'array' },
			alternatives: { type: 'array' },
			activeAlternativeId: { type: 'string' },
			activeSessionId: { type: 'string' }
		}
	});
	tool.declareParams([
		{ name: 'allowAi', label: 'Enable AI Prompt Relay', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Required — the entire flyer is designed by the AI through tool.requestAI.' },
		{ name: 'allowObjectCRUD', label: 'Enable CMS Object CRUD', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Stores chat history in ai-chat-sessions-uniconbaseapps (add it to allowedObjectTypes with role editor, scope instance) and reads the optional CompanyProfile records. Shared memory and photos use the CMS scope-sharing API and do not need any helper object types.' },
		{ name: 'allowExportPdf', label: 'Enable PDF Export', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets Export PDF download a real PDF locally and lets the optional Export PDF link upload a PDF copy. Set to no to turn PDF export actions off.' },
		{ name: 'allowUpload', label: 'Enable Image Upload', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets the user upload a photo or logo to use in the flyer (Photos tab and Images tab).' },
		{ name: 'allowFileFetch', label: 'Enable Large-file Download', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets Google Fonts load through the CMS relay (fonts.googleapis.com and fonts.gstatic.com), the free image search/download free photos, the Page import button read public web pages and PDF/PNG/HTML exports embed remote photos as data URLs (requestFileBinary). For image search allow hosts commons.wikimedia.org, upload.wikimedia.org and api.openverse.org; also allow fonts.googleapis.com and fonts.gstatic.com for Google Fonts. For external image URLs, allow their hosts in Allowed File Fetch Hosts or enable Allow All File Fetch Hosts; for CORS-blocked image servers enable Auto-mirror CORS-blocked files.' },
		{ name: 'allowImageLibrary', label: 'Enable Free Image Search', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Shows the Images tab with free image search in the preview right panel (Wikimedia Commons and Openverse, with Load more). Needs allowFileFetch and the relay hosts allowed. Turn off to keep only folder photos, uploads and pasted image URLs.' },
		{ name: 'allowBinaryUpload', label: 'Enable Binary Upload', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Stores a picked library image and the optional online PDF link copy in CMS storage (requestUploadBinary) so the flyer keeps stable URLs. Set to no to keep exports local only.' },
		{ name: 'allowAiVision', label: 'Enable AI Vision for Reference Templates', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets the Template button read an uploaded PDF or image flyer with tool.requestAIVision, so the AI can match its layout and colours. The field settings must also turn on AI Vision, browser-side PDF tools (for PDF templates) and Large-file download (for uploaded files).' },
		{ name: 'defaultFormat', label: 'Default Target Format', type: 'text', default: 'a4-poster', severity: 'optional', hint: 'Format id selected on first load (default a4-poster): a4-poster, whatsapp-status, instagram-post, instagram-portrait, facebook-post, linkedin-post, x-post, a5-flyer, a4-landscape.' },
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
		adoptLoadedSessionsToPageChats();
		applyActivePageChatState(DB.activePageId);
		repairInterruptedAgentPlans();
		renderAll();
		persist(true, true);
	});

	loadSharedScopeWorkspace();
	loadCompanyProfiles();

	tool.onValueChange(function (newValue) {
		if (_aiBusy || _agentRunActive) return;
		var incoming = '';
		try { incoming = JSON.stringify(newValue); } catch (e) { return; }
		if (incoming === _lastStagedJson) return;
		var previousActivePageId = DB.activePageId;
		DB = normalizeDB(newValue);
		if (DB.activePageId !== previousActivePageId) {
			_pageChatMessageCache = {};
			applyActivePageChatState(DB.activePageId);
		} else {
			_activeSessionId = sessionIdForPage(DB.activePageId);
			DB.activeSessionId = _activeSessionId;
			if (DB.chatCache && DB.chatCache.messages && DB.chatCache.messages.length) {
				var mappedSessionId = sessionIdForPage(DB.activePageId);
				var cachedSessionId = String(DB.chatCache.sessionId || '');
				var firstPageId = (DB.pages && DB.pages[0] && DB.pages[0].id) || '';
				var cacheBelongsToActivePage = mappedSessionId
					? cachedSessionId === mappedSessionId
					: (!cachedSessionId && DB.activePageId === firstPageId);
				if (cacheBelongsToActivePage) {
					CHAT.messages = sanitizeSessionMessages(DB.chatCache.messages);
					_pageChatMessageCache[DB.activePageId] = cloneChatMessages(CHAT.messages);
				}
			}
		}
		repairInterruptedAgentPlans();
		_captionEditing = false;
		resetDesignUndoHistory();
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

