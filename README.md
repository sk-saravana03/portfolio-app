# Portfolio app
- `server/` API (Express, MongoDB, Socket.IO)
- `admin/`  where you edit everything
- `site/`   the public portfolio

## Run on your computer (no accounts needed)
    cd server && npm install && cp .env.example .env
    npm run password        # paste the line into .env
    # set ADMIN_EMAIL, and JWT_SECRET to the output of:
    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
    npm run dev
In two more terminals:
    cd site && npm install && npm run dev      # http://localhost:5173
    cd admin && npm install && npm run dev     # http://localhost:5174
Without MONGO_URI and CLOUDINARY_URL, data and uploads stay on your computer.

## Put it online
1. MongoDB Atlas: create a free cluster, copy the connection string to MONGO_URI.
2. Cloudinary: copy the API environment variable to CLOUDINARY_URL.
   In Settings > Security, allow delivery of PDF and ZIP files.
3. API: deploy `server/` as a Node web service (for example on Render).
   Build `npm install`, start `npm start`. Set every value from .env.example,
   with NODE_ENV=production and ORIGINS set to your two Vercel addresses (no trailing slash).
4. Vercel: import the repo twice, with root `site` and root `admin`.
   Set VITE_API to the API address in both.
5. After any real change of content, also copy it to `site/src/default.json` if you want
   first-time visitors to see it while the API is waking up.

## Email copies of messages (optional)
Sign up at resend.com with the address you want to receive at. Set RESEND_API_KEY and
NOTIFY_EMAIL to that same address. Without your own domain, Resend only sends to it.

## Keep safe
Never commit `.env`. There is one admin account and no sign-up route.
