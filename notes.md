***"I love web programming"***

## Startup WebSocket

### How WebSocket works
- Starts as an HTTP request
- Server "upgrades" it to WebSocket
- Connection stays open
- Both sides can send anytime

### Backend
- `peerProxy.js` creates the WebSocket server
- It shares the same port as Express
- Messages get forwarded to all other users
- Ping/pong every 10 sec removes dead connections

### Frontend
- `notifier.js` opens the connection to `/ws`
- `broadcast()` sends a message
- `addObserver()` listens for messages
- Dashboard shows them in Live Updates

### Tips
- Add a `/ws` proxy in `vite.config.js`
- Test with a normal + Incognito window
- DevTools → Network → ws → Messages
- Deploy with `-h simon.studybuddy.click`

## Simon WebSocket
- WebSocket starts as an HTTP request that gets **upgraded** (`101 Switching Protocols`), then stays open as a **full-duplex** connection, so the server can push messages without being asked.
- On the backend, `peerProxy.js` attaches a `WebSocketServer` to the Express server, keeps track of connections, forwards each message to the other clients, and uses **ping/pong** to drop dead connections.
- On the frontend, `gameNotifier.js` connects, broadcasts game events (start, score) and tells React components when messages arrive.
- `vite.config.js` needs a `/ws` proxy (`ws: true`) to forward WebSocket traffic to port 3000 during development. Production ignores it.
- Debugging: Chrome DevTools → Network → `ws` → Messages shows every frame sent and received.
- Testing with two users: use a normal window and an Incognito window so each one has its own login cookie.

## Startup DB

- `database.js` holds all the Mongo code. `index.js` just calls `DB.getUser()` etc.
- `findOne({ email })` finds one document; `find().toArray()` gets them all.
- URL ids are strings, so I use `Number(id)` before searching.
- Endpoints that use the database need `async` and `await`.
- `replaceOne` replaces the whole document, so deleted fields (like the token) really get removed.
- Pattern for updates: get from Mongo → change in JS → save back.
- dbConfig.json is in .gitignore so my password never goes to GitHub.

## Startup Service:
### What I did
- Added a `service` folder with an Express server on port 4000
- Added register, login, and logout endpoints using bcrypt and an auth cookie
- Added endpoints for study sessions, RSVPs, comments, and resources
- Replaced localStorage with `fetch` calls to my backend
- Fetched a real quote from `quote.cs260.click`
- Switched to `deployService.sh`

### Things I learned
- The frontend and backend are two separate npm projects, so backend packages have to be installed inside `service`.
- When testing locally I need two servers running: `node index.js` (port 4000) and `npm run dev` (port 5173).
- `vite.config.js` forwards `/api` requests to my backend while debugging.
- Putting `verifyAuth` before an endpoint makes it require a login.
- My data is stored in memory, so it resets when the server restarts.
- If SSH times out, my IP probably changed. Update the SSH rule in my EC2 security group to "My IP".

### Commands I want/need to remember
```
node index.js &
kill %1
npm run dev
./deployService.sh -k /c/Users/tabby/Documents/production.pem -h 100.57.108.57 -s startup
```

## Startup React P2: Reactivity
- `useState` stores data. Calling the setter makes React re-render the page.
- Controlled inputs use `value={x}` and `onChange={(e) => setX(e.target.value)}`.
- `e.preventDefault()` stops a form from reloading the page.
- Make a new array (`[...list, newItem]`) instead of changing the old one, or React won't re-render.
- `.map()` builds a list of elements, and each one needs a unique `key`.
- `.filter()` makes a new list without certain items (used for Join and RSVP).
- `useEffect` with `[]` runs once when the component loads. Return a cleanup function to stop timers.
- Lifting state up: `userName` lives in `App` so the nav can change when someone logs in.
- JSX comments need curly braces: `{/* comment */}`.

## Simon React P2: Reactivity

- `useState` holds values. When they change, the component re-renders.
- `useEffect` runs code after render. With `[]` it runs once on load, which is good for fetching data.
- Lifting state up: login state lives in `App`. Login updates it through an `onAuthChange` callback.
- `{condition && <Component />}` shows a component only when the condition is true.
- Scores are saved in localStorage for now. Fake player scores come from a `setInterval` until WebSocket is added.
- Run with `npm run dev`, not Live Server. Stop it with Ctrl+C.
- Deploy: `./deployReact.sh -k <pem> -h <domain or IP> -s simon`. It builds with Vite and copies `dist` to the server.
- If the site times out, check that the EC2 instance is running and the DNS points to the right IP.
- If git push is rejected, run `git pull` first.

## React Phase 1: Routing
### What I learned
- React apps only have ONE HTML page. React swaps the content inside `<div id="root">`.
- The header and footer go in `app.jsx` once instead of on every page.
- Each page is its own component in its own folder with its own CSS.
- In React, `class` becomes `className` and `for` becomes `htmlFor`.
- `NavLink` replaces `<a href>` so pages switch without reloading.
### Things I ran into
- I had to run `npm install` before `npm run dev` would work.
- `node_modules` needs to be in `.gitignore`.
- If I typed `.html` in the URL, I saw my old page instead of the React one.
### Deploy command
`bash deployReact.sh -k /c/Users/tabby/Documents/production.pem -h startup.studybuddy.click -s startup`

## CSS
### What I learned
- `@import` for fonts must be the very first line in the CSS file, or the browser ignores it.
- CSS doesn't show errors. A typo or wrong bracket silently breaks the rules after it, so I use dev tools to check what's applied.
- Order matters: later rules win. My stylesheet goes after Bootstrap, and media queries go at the bottom of the file.
- Specificity goes element < class < ID.
- Selector types: element (`header`), class (`.dashboard`), ID (`#userName`), pseudo (`:hover`, `:nth-child`), attribute (`input[type="radio"]`).
- Combinators: space = any descendant, `>` = direct child, `+` = next sibling, `~` = any later sibling.
### Layout
- Flexbox page: `body { display: flex; flex-direction: column; min-height: 100vh; }` plus `main { flex: 1; }` keeps the footer at the bottom.
- Grid: `repeat(auto-fit, minmax(300px, 1fr))` makes cards wrap on their own as the window shrinks.
- Media queries like `@media (max-width: 600px) { ... }` apply CSS only on small screens.
- Test phone sizes in dev tools: F12, then the phone icon.
### Images
- `img { max-width: 100%; }` stops images from overflowing on phones.
- A `width="500"` in the HTML locks an image's size. Remove it and size the image in CSS instead.
- `width: 100%` plus `object-fit: cover` makes a full-width banner without squishing the photo.
### Deploying
- Saving only changes my laptop. `git push` updates GitHub. The deploy script updates the live site.
- `127.0.0.1:5500` is Live Server on my computer only. Never submit it.
- After deploying, hard-refresh with Ctrl + Shift + R.
- Run the deploy script from inside the project folder, since it copies everything in that folder.
- Deploy using `startup.studybuddy.click` as the host, because `studybuddy.click` alone doesn't resolve.
### Still to do
- [ ] Replace the random picsum photo with a real study photo
- [ ] Add Bootstrap classes to `index.html` and `session.html`
### Deploy command
```
./deployFiles.sh -k /c/Users/tabby/Documents/production.pem -h startup.studybuddy.click -s startup
```

## Deliverable Notes — Startup HTML
### What I did

- Made three pages: index.html, dashboard.html, and session.html, linked with a nav bar
- Used header, nav, main, section, and footer tags
- Added placeholders for login, database data, and realtime updates
- Added images and a link to my GitHub repo

### Things I learned

- Typing a file path wrong on GitHub can break things and cause git pull to fail
- Had to trust my folder in VS Code before Git would work
- I struggle with the syntaxing of HTML. I need to not procrastinate in order to have more time to complete the assignments and be sure that I am coding them correctly.

### Commands I want to remember
```
git pull
git add .
git commit -m "message"
git push
./deployFiles.sh -k <pemkey> -h studybuddy.click -s startup
```
