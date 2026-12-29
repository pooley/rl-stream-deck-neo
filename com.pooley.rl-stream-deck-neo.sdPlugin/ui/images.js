/** "Choose…" buttons next to the image fields: <input type="file" data-path-of="id of the text field">. */
for (const picker of document.querySelectorAll("[data-path-of]")) {
  picker.addEventListener("change", () => {
    // Stream Deck gives the full path of the file, URL-encoded, after the usual fake prefix.
    const path = decodeURIComponent(picker.value.replace(/^C:\\fakepath\\/i, ""));
    picker.value = "";
    if (!path) return;
    const field = document.getElementById(picker.dataset.pathOf);
    field.value = path;
    field.dispatchEvent(new Event("change"));
  });
}
