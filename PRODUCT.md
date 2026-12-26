# Plum Steps

## Platform

Web. An editor and portable guides that work without a backend, including offline from a downloaded HTML file.

## Users and use

Plum is publishing an independent open-source product for people to use and adapt. The first audience we are testing is maintainers, support teams, and educators who already have recordings or screenshots and need to explain a workflow. Readers should be able to follow a guide without an account or installation.

## Stack

The implementation choice is TypeScript and React with a static build. The viewer uses the browser directly. Any operation on media must stay local to the browser. The editor includes English and Korean.

## Goals

- Start with a short recording, pasted image or a series of screenshots. Find stable screen states without sending material to a model. Always let the author review and adjust selections.
- Edit a sequence of instructions, position click targets and cover private parts of screenshots. Burn covered regions into pixels before exporting. Keep editing state clearly separate from distribution.
- Give readers accessible controls, a printable option and a portable self-contained file.
- No analytics, hidden uploads, external font requests or network requirements for editing. Keep distribution inexpensive to maintain.
