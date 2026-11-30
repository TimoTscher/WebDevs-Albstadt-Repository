const express = require("express");
const path = require("path");

const app = express();
const PORT = 3000;

app.use("/css", express.static(path.join(__dirname, "css")));
app.use("/js", express.static(path.join(__dirname, "js")));
app.use("/images", express.static(path.join(__dirname, "images")));

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.get(/^\/[a-z0-9-]+\.html$/, (req, res) => {
    res.sendFile(path.join(__dirname, req.path), err => {
        if (err && !res.headersSent) {
            res.status(404).send("Seite nicht gefunden");
        }
    });
});

app.listen(PORT, () => {
    console.log("Frontend läuft auf http://localhost:" + PORT);
});
