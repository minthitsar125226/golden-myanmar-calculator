# GitHub Actions APK artifact retention

The Android build workflow deletes existing Actions artifacts before uploading the newly built APK. This keeps the repository's Actions artifact storage from filling up with repeated debug APKs. Source code, model files, and Cloudflare resources are not deleted by this cleanup step.
