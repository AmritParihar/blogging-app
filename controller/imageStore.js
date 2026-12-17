const Image = require("../DB connection/Models/image");

const URL_PREFIX = "/images/";

// Saves an uploaded file and returns its URL
const saveImage = async (userId, file) => {
  const image = await Image.create({
    userId,
    contentType: file.mimetype,
    data: file.buffer,
  });
  return URL_PREFIX + image.id;
};

const deleteImage = async (url) => {
  if (url && url.startsWith(URL_PREFIX)) {
    await Image.deleteOne({ _id: url.slice(URL_PREFIX.length) });
  }
};

const serveImage = async (req, res) => {
  try {
    const image = await Image.findById(req.params.id);
    if (!image) return res.status(404).json({ message: "Image not found" });
    res.set({
      "Content-Type": image.contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=86400",
    });
    res.send(image.data);
  } catch (error) {
    console.error("Error loading image:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { saveImage, deleteImage, serveImage };
