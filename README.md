# Frontend

## Local authentication

Start the OpsDesk backend on port 3000, then run `npm.cmd run start` here.
The Angular dev server proxies `/api` to that backend so browser-managed
refresh cookies work on the same origin. In a deployment, serve the SPA and
proxy `/api` on the same origin.

The auth client types come from the backend OpenAPI JSON. Run
`npm.cmd run api:generate` with the backend running to regenerate them.
An alternate document URL can be passed after `--`.

### Browser smoke test

1. Open `http://localhost:4200/register` and register a test organisation and owner.
2. Follow **Go to sign in**. Sign in with the owner's email and password.
3. Reload the dashboard. The browser's refresh cookie should restore the session.
4. From the account menu, open **Change password** and submit the current and new
   password. Confirm the success message.
5. Use **Log out** and sign in again with the new password.
6. Log out, open **Forgot password?**, and request a reset. Verify the generic
   confirmation. With SMTP configured, open the link from a controlled test inbox,
   confirm the address bar loses its fragment, and set a new password.
7. For employee sign-in, open an invitation issued by a test organisation,
   accept it, then use the **Employee ID** tab with that organisation's code and
   employee ID. Use **Log out of all devices** and reload to verify sign-out.

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.1.5.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
