-- Optional: raise the stored-file limit of site images from 5 MB to 15 MB.
-- Photos are already resized and optimized in the browser (usually 0.3–2 MB),
-- so this mainly lets larger animated GIFs through, which are stored unchanged.
-- Existing images are not touched.
update storage.buckets
   set file_size_limit = 15728640,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif']
 where id = 'site-images';
