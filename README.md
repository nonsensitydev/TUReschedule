# TUReschedule
A remake of TUCMC's schedule website.

## Quick start

Start website:

    npm run dev
   Visit website:
   http://localhost:3000/app


## Assets

Edit foreground:

    \public\img
Edit background

    \public\bg
Edit Exam

    \public\exam

all files in png format
dimensions: 2388 x 1768px
default background must be named: "default.png"

## API
List backgrounds example usage:

    http://localhost:3000/api/listBackgrounds
Expected Result:

    ["default.png", "background1.png", "background2.png"]



Get backgrounds example usage:

    http://localhost:3000/api/getBackground?name=default.png
Expected result: the image
