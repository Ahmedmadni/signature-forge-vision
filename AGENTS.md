<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- AI document review uses an authenticated streaming HTTP route and server-only Gateway helpers; paid AI calls and secrets must never run in the browser.
- Review documents and results stay in session memory; only durable AI access-block metadata is stored server-side to prevent repeated denied calls.
