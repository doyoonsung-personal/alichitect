# Recover a browser session archive

Hosted sessions are saved in the browser profile under the account that created them. Sessions saved before account ownership was recorded stay in the original browser storage. Because that older archive can include sessions from different people, recover it only if you administer the original browser profile and have permission to access its contents.

1. In the original browser profile, open Alichitect at the same site address you used for the old sessions. In Chromium DevTools, open **Application → Local Storage**, select that site, and copy the value of `ab.sessions.v1`. If the key is missing, this profile has no legacy archive for that site.
2. Save the value as a private `.json` file on your computer. Sign in with the account under which you want to keep the imported design.
3. In Alichitect, choose **Sessions → Import session**. Open the file, choose one session you are authorized to keep, then select **Import session**. Each import creates a new copy.

The importer validates the saved cloud and workflow documents. It restores technical settings, committed memory, and revision prompts and notes. The canvas rebuilds from the saved design, and the old per-revision change lists and estimate fields are omitted. If a session fails validation, its data stays in the original archive.

If a current save fails, **Download session backup** creates a private JSON file that can be opened using the same import flow. Client PDFs are separate from session backups and use the export controls.

While that tab is open, Alichitect also keeps failed or conflicting saves for the account that made them. Returning to the original account can recover the tab’s working copy. Use the JSON backup to keep a copy after closing the tab.

After a conflict or storage error, return to the original account in the same tab and download the backup before closing the tab. If the browser cannot save to tab storage either, the last copy may exist only in that open tab. Keep backup files private because they contain the conversation.
