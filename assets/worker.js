importScripts('filters.js');
self.onmessage = ({ data: job }) => {
  try {
    const pixels = ArtifyFilters.apply(new Uint8ClampedArray(job.buffer), job.width, job.height, job.style, job.strength);
    self.postMessage({ buffer: pixels.buffer }, [pixels.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
