# Event Manager — Project Overview

## Description
An Event Manager application where users can create, manage, and participate in events. A key feature is the integration with Google Calendar to synchronize events seamlessly.

## Core Features & Requirements

### Authentication
- Login and Registration exclusively using Google Authentication.

### Event Management
- Users can create new events (Title, Description, Start Time, End Time, Location).
  - The form follows the ecosystem design principles (DAN-129): it shows only the required fields (Title, Start). A "More options" switch shows the optional ones (End, Icon, Type, Location, Description) and keeps their values when hidden. While it is off, a read-only line lists what will be saved ("ends 1 hour later · Running icon (auto) · joined"); tapping a value opens the options and focuses that field. The switch starts on when editing an event that has optional values, its last state is remembered per browser, and an error in a hidden field opens it.
  - Defaults match MCP `create_event` and GraphQL `createEvent`: end one hour after the start, participation `JOINED`, icon suggested from the title.
- The creator edits an event in place on its panel and page: click the title, time, location, description or icon; Enter or leaving the field saves, Escape cancels, and a quiet "Saved" shows. "Edit all" opens the full form as a fallback.
- Web addresses in a description or location are links that open in a new tab, on the panel, the page and the shared calendar. For the creator, clicking a link opens it and clicking the text around it edits. From the iPhone Home Screen app (iOS 17+), `https` links open in Safari instead of the in-app view; iOS gives web apps no way to open the default browser.
- Users can update or delete their own events.

### Refresh on phones
- Pulling down anywhere on a page that is scrolled to its top refreshes the app (DAN-138): it loads the new version if one was deployed, otherwise it reloads the data on screen and keeps the current view and date. Offline, the screen stays as it was and a short message says so. Open sheets and dialogs do not react to the pull.
- The page itself never moves: dragging where nothing can scroll does nothing (`lockPageBounce.ts`), so iOS cannot pull the whole app off the screen.

### iPhone Home Screen app
- The app fills the whole screen, behind the status bar and down to the bottom edge. iOS opens it one status bar short (reported on iOS 18 and 26); the `html.home-screen-app` rule in `index.css` works around that (DAN-141). Do not size fixed elements past the viewport instead: iOS does not draw them there.

### Participation
- Users can browse available events.
- Users can join/participate in events created by others.

### Google Calendar Sync
- Events created or joined in the application should automatically sync with the user's Google Calendar.
