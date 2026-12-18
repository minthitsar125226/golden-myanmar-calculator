# Ring Detection Cloud API Proxy (Roboflow V2)

This Worker keeps the Roboflow API key on the server and proxies image inference for the Android/Capacitor app.

## Fixed model
- Workspace/project: `goldsmithsmyanmar/ring-detection-qv7w2-kowhc`
- Dataset/model version: `2`
- API: `https://serverless.roboflow.com/goldsmithsmyanmar/ring-detection-qv7w2-kowhc/2`

## Deploy
1. From this directory, deploy with Wrangler: `npx wrangler deploy`.
2. In Cloudflare Worker settings, add **Secret** `ROBOFLOW_API_KEY` with your Roboflow API key (never put this key in the APK or Git).
3. Set the `ALLOWED_ORIGINS` variable to comma-separated app origins if using web builds. Capacitor defaults allow `https://localhost,capacitor://localhost,http://localhost`.
4. Test `GET https://<worker-host>/health`.
5. In the app's build environment set `VITE_RING_DETECTION_API_URL=https://<worker-host>/detect`.

## Request
POST /detect JSON:
`{ "imageBase64": "<raw base64 image bytes>", "confidence": 0.5 }`

The Worker forwards the image to Roboflow Serverless using Bearer authorization and returns the raw prediction JSON. The confidence value is converted to Roboflow's 0-100 query parameter. NMS overlap is set to 50.

## Security / limits
- The Roboflow key is a Worker secret; client APK only knows the public proxy URL.
- This endpoint is publicly reachable by the app. Restrict origins for browser builds and configure Roboflow usage alerts/limits; CORS alone does not prevent non-browser abuse.
- Base64 image input is capped at about 8 MB; larger images should be compressed/resized client-side.
- User images are transmitted to Roboflow Cloud for inference.
