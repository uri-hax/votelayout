/**
 * Permissions that align with the database
 */
export enum Permission {
    NONE = 0,
    READ = 1,
    UPDATE = 2,
    ADMIN = 3,
    OWNER = 4,
}

export function stringToPermission(s: string): Permission {
    switch (s) {
        case 'None':
            return Permission.NONE;
        case 'Read':
            return Permission.READ;
        case 'Update':
            return Permission.UPDATE;
        case 'Admin':
            return Permission.ADMIN;
        case 'Owner':
            return Permission.OWNER;
        default:
            throw Error(`Couldn't parse permission: ${s}`);
    }
}

export function permissionToString(p: Permission): string {
    switch (p) {
        case Permission.NONE:
            return 'None';
        case Permission.READ:
            return 'Read';
        case Permission.UPDATE:
            return 'Update';
        case Permission.ADMIN:
            return 'Admin';
        case Permission.OWNER:
            return 'Owner';
        default:
            throw Error(`Couldn't parse permission: ${p}`);
    }
}

/**
 * Custom BackendError class with status and message
 *
 * @field statusCode: The HTTP status code that was returned
 * @field message: The message from the backend
 */
export class BackendError extends Error {
    statusCode: number;
    message: string;

    constructor(statusCode: number, message: string) {
        super(`Request failed. Status code: ${statusCode}, message: ${message}`);
        this.statusCode = statusCode;
        this.message = message;
        this.name = 'BackendError';

        // for environments that transpile to ES5
		if (typeof Object.setPrototypeOf === 'function') {
			Object.setPrototypeOf(this, new.target.prototype);
		}
    }
}
