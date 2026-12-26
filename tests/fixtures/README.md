## Synthetic screen recording

`changes.webm` contains four 1.5-second screens. The second adds a menu to a light background. The third switches to teal. The fourth adds a white dialog.

Generate it with FFmpeg, using a shell with single-quoted strings.

```sh
ffmpeg -f lavfi -i 'color=c=0xf7f4fe:size=640x360:rate=15:duration=6,drawbox=x=45:y=40:w=100:h=40:color=0x6c39d6:t=fill,drawbox=x=45:y=85:w=170:h=152:color=0x443366:t=fill:enable=between(t\,1.5\,2.99),drawbox=x=0:y=0:w=640:h=360:color=0x1997a1:t=fill:enable=gte(t\,3),drawbox=x=200:y=100:w=240:h=160:color=white:t=fill:enable=gte(t\,4.5)' -an -map_metadata -1 -pix_fmt yuv420p -c:v libvpx-vp9 -g 15 -lossless 1 changes.webm
```
