# Catlas Design System

Colours, fonts, animation, cats, logo and design references. The owner's
provided designs always win over anything written here.

- **Colour split:** Galaxy Black `#060507` 60%, Seal Gray `#CBCFD2` 30%, Sunrise
  Yellow `#F74801` 10%.
- **Buttons:** use Sunrise Yellow `#F74801` for the accent. Choose text and
  hover treatments that maintain the contrast requirements below.
- **Minor colours** (the owner left these to the agent): red `#ef4444` for
  errors, the route trail and the destination pin; emerald `#10b981` for success
  and arrival; light grey `#e5e7eb` for borders; mid grey `#6b7280` for muted
  text. These utility colours are not part of the percentage split.
- **Typography:** use Ancola for headlines and SFT Schrifted Sans for all
  remaining text. The family names are configured; licensed font files still
  need to be added for those typefaces to render instead of the fallbacks.
- **Icons:** always from the icon package. Never emojis, never hand-pasted SVGs
  when an icon exists. Every icon has a light animation (for example, the
  location icon bobs up and down like a map pin).
- **Student app bottom navigation:** inactive destinations show icons only. The
  active destination expands to show its label. This behavior applies only to
  the student app bottom navigation, not other website navigation.
- **Cards** (bordered containers) lift upward on hover and show a shadow
  underneath to show they were lifted.
- **Animation:** use Motion for page transitions, cards, icons, modals and
  messages. Keep it short and light for slow phones. Turn animation off for
  `prefers-reduced-motion` and in low data mode.
- **Error messages:** red, with an animation of a crying cat. Always include
  clear text too.
- **Success and congratulation messages:** an animation of a happy cat. It
  appears on arrival at the destination, when an account is created, and when an
  email is verified.
- **404 and empty screens:** show a cat animation with a short line of text (the
  crying cat for 404; a calm waiting cat for empty screens such as no results,
  no bookmarks or no classes). The cat animations are inline components in
  `apps/web/src/components/cats/`, not SVG files to be supplied. On the 404 page
  the crying cat holds a magnifying glass and looks around for what was not
  found. The calm waiting cat is still a stub.
- **Logo (supplied):** use `logo-light.png` on light surfaces and
  `logo-dark.png` on dark surfaces. Both are in `apps/web/public/`; the light
  variant is the favicon. Do not redraw or recolour the supplied marks.
- **Provided designs:** the owner provides the designs for the website. Copy the
  layout exactly. Do not redesign, rearrange or "improve" it, and do not change
  anything the owner has specified.
- **Themes:** Dark, Sepia, AMOLED, Midnight and Galaxy are available. Sepia uses
  the owner's coconut and softened cream palette. AMOLED uses a true black
  background; Midnight uses deep navy surfaces. Galaxy uses Galaxy Black, Seal
  Gray and Sunrise Yellow with the requested font families. The theme choice is
  saved on the device and revealed with the theme transition.
- Mobile-first.

Never hardcode colours or fonts in components. Use the tokens in
`apps/web/src/styles/tokens.css`. The public website uses the new palette; the
student app offers it as the optional Galaxy theme.

Theme colors are defined in `apps/web/src/styles/tokens.css`. Keep those tokens
in sync with this theme list when adding or changing a theme.

## Contrast rules (decided)

Text must reach a contrast ratio of 4.5:1 against its background (3:1 for large
text and icons). Recheck contrast combinations for the new palette before
applying them to interface text and controls.

## Design references

The owner will provide the final website designs, modified from the reference
screens below (screenshots of Figma community files). Use the references for
layout ideas only.

- Use the Catlas colours (Galaxy Black, Seal Gray and Sunrise Yellow). Do not
  use the purple and pink of the references.
- Do not reuse the TUP Navigate name, logo or photos. They belong to another
  university. The Catlas `logo-light.png` and `logo-dark.png` files and the demo
  photos come from the owner.

Reference screens:

1. **Splash screen:** the logo and the name centred on a soft gradient.
2. **Home:** a wide photo at the top, the app name, a rounded search bar
   labelled "Explore", a "Legend" row of small tiles (an icon and a short code,
   with a "See all" link), and a "Category" grid of photo cards, each with a
   title and a floor count.
3. **Building detail:** a back button, a large rounded photo with a shadow, the
   building name, three outlined pills ("5 floors", "42 rooms", "labs"), and an
   "About the building" card with a heading and a short description.
4. **Map view:** a top bar with a back button, the title "MAP VIEW" and a
   profile icon; a compass button and zoom in and zoom out buttons on the map; a
   bottom sheet with a pin icon, the building name and timings, and a **Go to
   Details** button.

How Catlas adapts them:

- The building pills (floors, rooms, labs) are counted from the building's
  indoor places: floors are the number of different floors, rooms are the number
  of rooms, and labs are the places typed as lab. The owner can override the
  numbers.
- The map view's **Go to Details** button opens the location card.
- A splash screen shows the logo and name for a moment when the app first loads.
- **Home screen (decided):** top to bottom: the photo and the Explore search
  bar, recent searches as chips, the Next class card, Events, Announcements, a
  Legend row of faculty tiles (each opens that faculty's buildings), then
  Category cards (building types such as Laboratory and Library, with floor
  counts). Nearby places are not listed on Home; the Near me shortcut searches
  for and displays nearby buildings using the user's location.
- **Opening hours (decided):** each building can have optional opening hours. If
  set, they show on the map sheet and the location card. If empty, nothing is
  shown.
