for view in Chase Side Deck Above Arena; do
 case "$view" in
 Side) x=190;;
 Above) x=263;;
 *) x=265;;
 esac
 for v in 0 6000 8000 12000 16000 22000 24000 28000; do
 cat /tmp/$1$view$v.png
 done | ffmpeg -y -loglevel error -f image2pipe -i - -vf "crop=300:315:$x:117,tile=4x2" -frames:v 1 /tmp/$1$view-sheet.png
done
