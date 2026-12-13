const input = document.getElementById("desk");
const status = document.getElementById("status");

chrome.storage.sync.get("desk").then(({ desk }) => {
    input.value = desk ?? "http://localhost:3000";
});

document.getElementById("save").addEventListener("click", async () => {
    await chrome.storage.sync.set({ desk: input.value.trim() || "http://localhost:3000" });
    status.textContent = "Saved.";
});
