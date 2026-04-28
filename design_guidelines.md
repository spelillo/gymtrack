# LifeBud Fitness Tracking App - Design Guidelines

## Design Approach
**Style**: Modern Dark Glassmorphism with Cyberpunk Aesthetics
Drawing inspiration from Apple Fitness+ premium feel combined with Linear's clean interface and Stripe's subtle sophistication. The dark theme with neon accents creates an energetic, motivational atmosphere perfect for fitness tracking.

## Typography
- **Primary Font**: Inter (Google Fonts) - clean, modern, excellent readability
- **Display**: 600-700 weight, 3xl-6xl sizes for headlines
- **Body**: 400-500 weight, base-lg sizes
- **Metrics/Stats**: 700-800 weight (tabular numbers), xl-4xl sizes
- **Hierarchy**: Large bold numbers for stats, medium weight for labels, light weight for descriptions

## Layout System
**Spacing Primitives**: Use Tailwind units of 4, 6, 8, 12, 16, 20 (p-4, gap-6, mb-8, py-12, etc.)
- Mobile: 4-8 units for padding/margins
- Desktop: 8-20 units for sections
- Cards: 6-8 units internal padding
- Section spacing: py-16 to py-24

## Core Components

### Glassmorphism Cards
- Background: backdrop-blur-xl with bg-white/5 or bg-cyan-500/5
- Border: 1px border-white/10
- Shadow: Multiple layered shadows for depth
- Rounded: rounded-2xl or rounded-3xl
- Subtle glow on hover using cyan accent

### Buttons
**Primary (Gradient)**: Cyan-to-blue gradient background with white text, shadow-lg shadow-cyan-500/50 for glow
**Secondary (Glass)**: Transparent with border-white/20, backdrop-blur
**Buttons on Images**: backdrop-blur-md bg-black/30 with white text and border-white/40

### Navigation
**Landing**: Sticky glass navbar with backdrop-blur-xl, logo left, menu center, CTA right
**App**: Vertical sidebar (desktop) with glassmorphism, bottom tab bar (mobile) with active indicator glow

### Stats Display
Large numerical displays with gradient text effects (bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent), small labels below, circular progress indicators with neon strokes

### Form Inputs
Glass-styled inputs with backdrop-blur, border-white/10, focus state with cyan glow (ring-2 ring-cyan-500/50), floating labels

## Page Specifications

### Landing Page (6 Sections)
1. **Hero**: Full-viewport (90vh) with fitness imagery (person exercising with tech overlay), large headline "Track Your Fitness Journey", gradient CTA buttons with blur backdrop, floating glass stats cards showing sample metrics
2. **Features Grid**: 3-column layout (1 on mobile), glass cards with neon cyan icons, feature titles, descriptions
3. **Dashboard Preview**: Large mockup image of app interface showcasing workout tracking, nested within glass container
4. **Stats Showcase**: 4-column metric display (2 on tablet, 1 on mobile) with animated numbers and circular progress rings
5. **Testimonials**: 2-column cards with user photos, quotes in glass containers
6. **CTA Section**: Centered with gradient background overlay, app download buttons

### Login Page
Single centered glass card (max-w-md), floating on gradient background, logo at top, form inputs with glass styling, gradient submit button, subtle particle effects in background

### App Dashboard
**Layout**: Sidebar navigation + main content area
**Main**: Grid of glass metric cards (2-3 columns), recent activity feed, quick action buttons
**Workout Tracking**: Large central timer/progress display, exercise list below, glassmorphic overlay controls

## Images Required

**Hero Image**: High-energy fitness scene - athlete with smartwatch/fitness tracker in modern gym, slightly desaturated with cyan color grade overlay (position: background cover with gradient overlay from-transparent via-[#0a1628]/80 to-[#0a1628])

**Dashboard Preview**: Clean mockup of app interface showing workout stats, progress graphs, and activity timeline (position: center of section with subtle glow shadow)

**Testimonial Photos**: 6 diverse athlete headshots in circular frames with cyan border glow

**Background Patterns**: Subtle geometric grid pattern or topographic lines at 5% opacity throughout pages

## Visual Effects
- Glow effects: shadow-lg shadow-cyan-500/30 on interactive elements
- Gradient overlays: Consistent deep blue gradients on all dark backgrounds
- Smooth transitions: 300ms duration on all interactions
- Subtle animations: Number count-ups for stats, pulse effect on active workout indicators
- Glass morphism: Consistent backdrop-blur-xl across all card components

## Accessibility
- Maintain 4.5:1 contrast ratio - cyan accent on dark backgrounds meets WCAG AA
- Focus states with visible cyan ring indicators
- Proper heading hierarchy throughout
- Label all form inputs clearly
- Interactive elements minimum 44x44px touch targets