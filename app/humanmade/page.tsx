"use client";

import { useState } from "react";

const Claude = () => {
  // input room
  const [no, setRoom] = useState("");

  // set image source
  const [imagePath, setImagePath] = useState("");

  // get image
  function getImage() {
    setImagePath(`/img/${no}.png`);
  }

  return (
    <main style={{ padding: 40 }}>
      <h1>Find an image by ID</h1>

      <input
        type="text"
        value={no}
        onChange={(room) => setRoom(room.target.value)}
        placeholder="Enter Your Room"
      />

      <button onClick={getImage}>Show Image</button>

      {imagePath && <img src={imagePath}/>}
    </main>
  );
}

export default Claude