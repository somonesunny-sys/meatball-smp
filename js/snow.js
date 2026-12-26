(() => {
    const canvas = document.createElement("canvas");
    canvas.style.cssText =
        "position:fixed; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:9999;";
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener("resize", resize);
    resize();

    // change these to your sprite file names
    const images = [
        "assets/images/snow1.png",
        "assets/images/snow2.png",
        "assets/images/snow3.png",
        "assets/images/snow4.png"
    ].map(path => {
        const img = new Image();
        img.onerror = () => console.error("Snow image failed to load:", path);
        img.src = path;
        return img;
    });

    function makeFlake() {
        return {
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: 8 + Math.random() * 16,   // pixels
            speed: 20 + Math.random() * 40, // pixels per second
            sway: Math.random() * Math.PI * 2,
            sprite: Math.floor(Math.random() * images.length)
        };
    }

    const flakes = Array.from({ length: 80 }, makeFlake); // number of flakes

    let last = 0;

    function draw(now) {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false; // keeps pixel art crisp

        for (const f of flakes) {
            f.y += f.speed * dt;
            f.sway += dt;
            f.x += Math.sin(f.sway) * 15 * dt;

            if (f.y > canvas.height) {
                f.y = -f.size;
                f.x = Math.random() * canvas.width;
                f.sprite = Math.floor(Math.random() * images.length);
            }

            const img = images[f.sprite];
            if (img.complete && img.naturalWidth > 0) {
                ctx.drawImage(img, f.x, f.y, f.size, f.size);
            }
        }
        requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
})();