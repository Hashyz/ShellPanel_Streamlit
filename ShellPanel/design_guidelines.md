# SSH Automation Panel - Design Guidelines

## Design Approach
**System-Based Approach**: Utility-focused server management application inspired by Portainer and phpMyAdmin interfaces. Dark terminal aesthetic with emphasis on clarity, information density, and functional efficiency.

## Core Design Principles
1. **Terminal-First**: Embrace monospace typography and dark coding aesthetics
2. **Information Density**: Maximize usable screen space for server management
3. **Status Clarity**: Immediate visual feedback for connection states and command execution
4. **Multi-Server Workflow**: Support simultaneous management of multiple connections

## Typography System

**Font Families**:
- Primary (Code/Terminal): 'Fira Code', 'Source Code Pro', 'Roboto Mono', monospace
- UI Elements: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif

**Hierarchy**:
- Page Titles: 24px/font-semibold
- Section Headers: 18px/font-medium
- Panel Headers: 16px/font-medium
- Body/Commands: 14px/font-normal (monospace)
- Labels/Meta: 12px/font-normal
- Terminal Output: 13px/font-normal (monospace, line-height: 1.5)

## Color Palette (User-Specified)
- Primary: #2C3E50 (dark blue)
- Secondary: #34495E (slate)
- Success: #27AE60 (green)
- Warning: #F39C12 (orange)
- Background: #ECF0F1 (light grey)
- Text: #2C3E50 (dark blue)
- Error: #E74C3C (red, for disconnected states)
- Info: #3498DB (blue, for informational messages)

**Dark Theme Application**:
- Main Background: #1a1e24
- Panel Background: #252a33
- Hover/Active: #2d3442
- Border: #3a4150
- Text Primary: #e4e7eb
- Text Secondary: #9ca3af
- Terminal Background: #0d1117
- Success Output: #27AE60
- Error Output: #E74C3C
- Command Input: #F39C12

## Layout System

**Spacing Units**: Use Tailwind spacing - primary units are 2, 3, 4, 6, 8
- Tight spacing: p-2, gap-2 (panel internals, list items)
- Standard spacing: p-4, gap-4 (cards, sections)
- Generous spacing: p-6, gap-6 (major sections)
- Large spacing: p-8 (page padding)

**Grid Structure**:
- Two-column layout: Server list (sidebar 320px) + Main workspace (flex-1)
- Responsive breakpoint at 1024px: Stack to single column on tablet/mobile
- Terminal panels use full available width within workspace
- Command history sidebar: 280px collapsible panel

## Component Library

### Navigation & Structure
- **Top Bar**: Fixed header with app title, connection status indicator, user menu (h-16, border-b)
- **Sidebar**: Server list with connection status dots, add server button, search filter (w-80, scrollable)
- **Tab Bar**: Horizontal tabs for multiple active server sessions (h-12, scrollable overflow)

### Server Management
- **Server Cards**: Display hostname, IP, status badge, last active time, quick actions (rounded-lg, border, p-4)
- **Connection Status**: Colored indicator dots (connected: green, disconnected: red, connecting: orange pulsing)
- **Add Server Form**: Modal overlay with connection fields, test connection button, save/cancel actions

### Terminal Interface
- **Command Input**: Full-width textarea with prompt indicator (">"), submit button, clear button (min-h-12, monospace)
- **Output Panel**: Scrollable terminal output with syntax highlighting, auto-scroll toggle, copy button (bg-[#0d1117], p-4)
- **Screen Sessions**: List view with session name, status, uptime, attach/detach/kill buttons (grid layout)

### Command History
- **History List**: Chronological command entries with timestamp, command preview, status icon (success/failure)
- **Search Bar**: Filter commands by text, server, date range (sticky header)
- **Quick Actions**: Click to copy, click to execute again, view full output

### Status & Monitoring
- **Connection Indicator**: Real-time status badge in tab headers (pulse animation for activity)
- **Activity Feed**: Recent actions log with timestamps, color-coded by action type (scrollable, max-h-64)
- **Resource Metrics**: CPU/Memory bars if available (compact, inline display)

### Forms & Controls
- **Input Fields**: Dark background (#252a33), light border (#3a4150), focused state with primary color glow
- **Buttons**: 
  - Primary: bg-primary, hover:brightness-110, px-4 py-2, rounded
  - Secondary: bg-secondary with similar states
  - Danger: bg-error for destructive actions
  - Icon buttons: p-2, rounded-md, hover:bg-hover
- **Dropdowns**: Dark themed, matching input style, keyboard navigable
- **Toggles**: Switch component for boolean settings (screen persistence, auto-scroll)

### Data Display
- **Tables**: Zebra striping for rows, sticky headers, sortable columns, monospace for IDs/paths
- **Code Blocks**: Syntax highlighting with line numbers option, copy button in top-right
- **Status Badges**: Rounded-full pills with appropriate color coding (px-3 py-1, text-xs)

## Interactions & Animations

**Use Sparingly**:
- Connection status: Subtle pulse animation (2s interval) for "connecting" state
- Tab transitions: Simple fade (150ms)
- Sidebar collapse: Smooth width transition (200ms)
- Command execution: Progress spinner during execution

**Focus States**: 2px outline in primary color with slight glow effect for accessibility

## Layout Specifications

**Main Dashboard**:
1. Fixed top navigation (app title, global actions)
2. Left sidebar with server list (collapsible on mobile)
3. Main content area with tabs for active sessions
4. Each tab contains: command input (top), terminal output (center), screen sessions manager (right panel or bottom)

**Server Detail View**:
- Grid layout: 2 columns on desktop (command panel + history), stack on mobile
- Terminal takes 60% width, history/sessions take 40%
- Full-width command input at top of terminal section

**No Hero Images**: This is a functional application panel - no marketing imagery needed. Focus on dense, information-rich layouts.

## Accessibility
- Keyboard shortcuts for common actions (documented in help panel)
- ARIA labels for all interactive elements
- Terminal output must support screen readers with semantic markup
- Color-blind safe status indicators (use icons + colors)
- Focus management for modal dialogs and tab navigation