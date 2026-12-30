# Activate staff access

Keep this branch off production until the endpoint is ready. Do not edit the public intake script. Use a separate standalone Apps Script project owned only by the tracker owner.

1. Open [Apps Script](https://script.google.com/home/start), create a project and replace Code.gs with this folder's Code.gs.
2. In Project Settings → Script properties set SHEET_ID to the private tracker ID and CLIENT_ID to the existing web client ID. Both values are in [the existing configuration](https://github.com/ramla-svg/mc-pre-enrollment/blob/6b4be12fd8597fb31254179b518d3abdfb506cd7/crm/config.js). Set CLIENT_SECRET from the same client in [Google Auth Platform](https://console.cloud.google.com/auth/clients?project=790531737479). Never commit or send the secret. Confirm the authorized JavaScript origin is https://enroll.masbatecolleges.com and that intended staff can use the OAuth app (add test users if in testing).
3. Run setup once as owner and authorize. It pins the spreadsheet owner and checks both tab names. Keep the Sheet and script project private. No staff need Sheet access.
4. Deploy → New deployment → Web app → Execute as me → Anyone. Only the API endpoint is public. All record operations require a server session. Copy the /exec URL into API_URL on the feature branch. Verify the deployment is yours before sending OAuth codes to it. Do not publish the branch with a blank URL.
5. After deployment sign in as owner. Check Staff Management, test Viewer and Registrar with approved accounts, revoke access and confirm the next refresh rejects the session. Confirm the intake remains unchanged. If login fails, check the OAuth project, Apps Script authorization, redirect handling and cross-origin response. Roll back the frontend to the previous commit if needed.

Staff entries are private Script Properties. Revocation invalidates the session on its next request. A one-minute check clears the open screen when active. Previously downloaded data cannot be recalled. Keep the same script project when updating deployments. Review any older CRM web apps separately. Do not remove the public form deployment.

Run node tests/crm-staff.cjs from repo root for simulated authorization checks. Live OAuth, Apps Script runtime and browser integration require deployment.
