const box = document.getElementById("lightbox");
const boxImg = document.getElementById("lightbox-img");
const images = Array.from(document.querySelectorAll(".shots img"));
let index = 0;

function show(i) {
    index = (i + images.length) % images.length;
    boxImg.src = images[index].src;
    boxImg.alt = images[index].alt;
    box.classList.add("open");
}

function close() {
    box.classList.remove("open");
}

images.forEach((img, i) => {
    img.addEventListener("click", () => show(i));
});

document.getElementById("lb-prev").addEventListener("click", () => show(index - 1));
document.getElementById("lb-next").addEventListener("click", () => show(index + 1));
document.getElementById("lb-close").addEventListener("click", close);

box.addEventListener("click", e => {
    if (e.target === box) {
        close();
    }
});

document.addEventListener("keydown", e => {
    if (!box.classList.contains("open")) {
        return;
    }
    if (e.key === "Escape") {
        close();
    }
    if (e.key === "ArrowLeft") {
        show(index - 1);
    }
    if (e.key === "ArrowRight") {
        show(index + 1);
    }
});