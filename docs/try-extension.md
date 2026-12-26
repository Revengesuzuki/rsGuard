# Does the extension work?

Below is an invented lure. Its addresses end in `.invalid`, so they lead nowhere.

> [!NOTE]
> A box that says **This looks like malware posted as a fix** should be at the top of this page. If it is missing, see the end.

Had the exact same error, this fixed it for me. Press Win+R and paste this: msh&#116;a https&#58;//fix.example.inva&#108;id/a.hta

Then get the [patched build](https://files.example.invalid/fix.zip).

What to try:

1. Select the command and copy it, or drag it to another window. Nothing is copied, and the page goes back to the box.
2. Click the link, with any button. A question comes first. **Stay here** or the Escape key closes it.
3. Press **Allow copying anyway** in the box. Now copying works, and the link still asks.

All of this works with the keyboard too. When copying is stopped, the focus moves to the box, so a screen reader reads the reason.

## The box is missing

- Reload this page. The extension does not start in pages that were open before it was loaded.
- Open `chrome://extensions` or `edge://extensions` and see whether **rsGuard for GitHub** is there and switched on. In Firefox it is
  gone after a restart, so load it again.
- In Chrome and Edge, is **Developer mode** still on? Without it the browser switches the extension off.
- Did the browser say that the manifest is missing? Then pick the folder that has `manifest.json` directly in it.

[Back to rsGuard](../README.md)
