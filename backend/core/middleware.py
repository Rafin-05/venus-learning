class ApiSecurityMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith('/api/'):
            response['Cache-Control'] = 'private, no-store'
            response['X-Content-Type-Options'] = 'nosniff'
            # The document `sandbox` directive must not ride on an image
            # response: browsers can refuse to render an <img> served with
            # it, which is how an uploaded avatar could upload fine yet
            # never display. Image responses keep the other headers.
            if response.get('Content-Type', '').startswith('image/'):
                response['Content-Security-Policy'] = "default-src 'none'"
            else:
                response['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'; sandbox"
            response['Cross-Origin-Resource-Policy'] = 'same-origin'
        return response
