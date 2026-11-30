import { getRequestConfig } from 'next-intl/server';
import { getUserLocale } from './index';
import { INTL_TIME_ZONE } from './intl-defaults';
import { getIntlMessageFallback, onIntlError } from './intl-errors';

export default getRequestConfig(async () => {
    const locale = await getUserLocale();
    return {
        locale,
        timeZone: INTL_TIME_ZONE,
        messages: (await import(`../../public/locales/${locale}/common.json`)).default,
        onError: onIntlError,
        getMessageFallback: getIntlMessageFallback,
    };
});
