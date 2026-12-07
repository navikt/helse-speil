import type {
    OpenApiDocument as OpenAPIObject,
    OpenApiOperationObject as OperationObject,
    OpenApiParameterObject as ParameterObject,
    OpenApiPathItemObject as PathItemObject,
    OpenApiPathsObject as PathsObject,
    OpenApiReferenceObject as ReferenceObject,
} from 'orval';

import { encodeComponentKeysInSpec } from './componentKeys';

const erstattÆØÅ = (text: string): string =>
    text
        .replace(/æ/g, 'ae')
        .replace(/Æ/g, 'Ae')
        .replace(/ø/g, 'oe')
        .replace(/Ø/g, 'Oe')
        .replace(/å/g, 'aa')
        .replace(/Å/g, 'Aa');

const erstattÆØÅIURLParametere = (
    parametere: (ParameterObject | ReferenceObject)[] = [],
): (ParameterObject | ReferenceObject)[] =>
    parametere
        .map((parameter) => parameter as ParameterObject)
        .filter((parameter) => parameter?.in !== undefined)
        .map((parameter) => {
            if (parameter.in === 'path' && typeof parameter.name === 'string') {
                const endretName = erstattÆØÅ(parameter.name);
                return endretName === parameter.name ? parameter : { ...parameter, name: endretName };
            }
            return parameter;
        });

const transformPathItem = (pathItem: PathItemObject): PathItemObject => {
    const endretPathItem: PathItemObject = { ...pathItem };

    if (endretPathItem.parameters) {
        // Erstatt ÆØÅ i URL-parameternavn tilsvarende det som ble gjort på path
        endretPathItem.parameters = erstattÆØÅIURLParametere(endretPathItem.parameters);
    }

    const metoder = ['get', 'put', 'post', 'patch', 'delete', 'options', 'head', 'trace'] as const;
    for (const metode of metoder) {
        const operasjon = endretPathItem[metode] as OperationObject | undefined;
        if (operasjon) {
            const endretOperasjon: OperationObject = { ...operasjon };
            // Ta bort security scheme fra hver operasjon, siden det håndteres av OBO-flyten i rutingen
            endretOperasjon.security = undefined;
            if (endretOperasjon.parameters) {
                // Erstatt ÆØÅ i URL-parameternavn tilsvarende det som ble gjort på path
                endretOperasjon.parameters = erstattÆØÅIURLParametere(endretOperasjon.parameters);
            }
            endretPathItem[metode] = endretOperasjon;
        }
    }

    return endretPathItem;
};

const lagOpenAPITransformer =
    (
        apiPrefix:
            | 'spesialist'
            | 'sporhund'
            | 'vilkarsproving'
            | 'medlemskap'
            | 'andre-ytelser'
            | 'avslagsdager'
            | 'sykepengegrunnlag'
            | 'spleis',
    ) =>
    (api: OpenAPIObject): OpenAPIObject => {
        // Ta bort security scheme fra toppen, siden det håndteres av OBO-flyten i rutingen
        let components = api.components;
        if (components) {
            components = { ...components };
            components.securitySchemes = undefined;
        }

        const endredePaths: PathsObject = {};

        for (const [path, item] of Object.entries(api.paths ?? {})) {
            // Endre fra /api/* til /api/spesialist/*
            const speilPath = path.replace(/^\/api\//, `/api/${apiPrefix}/`);
            // Erstatt ÆØÅ i paths siden Orval ikke takler det
            const pathUtenÆØÅ = erstattÆØÅ(speilPath);
            endredePaths[pathUtenÆØÅ] = transformPathItem(item);
        }
        return encodeComponentKeysInSpec({ ...api, paths: endredePaths, components: components });
    };

export const spesialistOpenAPITransformer = lagOpenAPITransformer('spesialist');
export const sporhundOpenAPITransformer = lagOpenAPITransformer('sporhund');
export const vilkarsprovingOpenAPITransformer = lagOpenAPITransformer('vilkarsproving');
export const medlemskapOpenAPITransformer = lagOpenAPITransformer('medlemskap');
export const andreYtelserOpenAPITransformer = lagOpenAPITransformer('andre-ytelser');
export const avslagsdagerOpenAPITransformer = lagOpenAPITransformer('avslagsdager');
export const sykepengegrunnlagOpenAPITransformer = lagOpenAPITransformer('sykepengegrunnlag');
export const spleisOpenAPITransformer = lagOpenAPITransformer('spleis');
