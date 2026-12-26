/*
Converts a world-space size into screen pixels, for both camera types:
- Perspective: shrinks with distance (clipW = -viewPosition.z)
- Orthographic: scales with camera.zoom, ignores distance (clipW = 1.0)
*/
float worldSizeToPixels(float worldSize, float viewportHeight, float clipW) {
    // ? 1 / tan(fov / 2) in perspective, 2 * zoom / (top - bottom) in ortho
    float worldToNdc = projectionMatrix[1][1];

    // ? NDC spans 2 units (-1 to 1) over the viewport height
    float ndcToPixels = viewportHeight * 0.5;

    float pixels = worldSize * worldToNdc * ndcToPixels;

    // ? clipW is -viewPosition.z in perspective (the 1 / z divide) and 1.0 in ortho (no divide)
    // * Explanation on video: www.youtube.com/watch?v=qjWkNZ0SXfo One formula that demystifies 3D graphics by Tsoding
    return pixels / clipW;
}
