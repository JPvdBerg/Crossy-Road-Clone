
##  Installation Steps

### 1. Clone the Repository

Open your terminal and run the following command to download the project and enter the directory:

```bash
git clone https://github.com/JPvdBerg/Crossy-Road-Clone.git
cd Crossy-Road-Clone

```

### 2. Install Dependencies

This project relies on **TensorFlow.js**, **Three.js**, and **Vite**. Install them all at once by running:

```bash
npm install

```

### 3. Start the Development Server

Launch the local environment with:

```bash
npm run dev

```

### 4. Open in Browser

Once the server starts, you will see a local URL in your terminal (usually `http://localhost:5173`).

* Open that link in **Chrome** or **Edge** for the best WebGL and AI performance.
* **Note:** You must allow camera access for the motion tracking to work.

---

##  Tips for Best Performance

To ensure the AI tracks your movements accurately, keep these environment tips in mind:

* **Lighting:** Front-facing light is best. Avoid heavy backlighting (like standing in front of a bright window), as it makes your silhouette hard for the AI to track.
* **Contrast:** If the AI is struggling to see your wrists, wearing a darker shirt against a light wall helps the **MoveNet** model distinguish your movements.

---
