#pragma once


#if defined(_MSC_VER)
	//
	// Windows/Visual C++
	//
	typedef signed char            zint8_t;
	typedef unsigned char          zuint8_t;
	typedef signed short           zint16_t;
	typedef unsigned short         zuint16_t;
	typedef signed int             zint32_t;
	typedef unsigned int           zuint32_t;
	typedef signed __int64         zint64_t;
	typedef unsigned __int64       zuint64_t;
	#if defined(_WIN64)
		#define ZPTR_IS_64_BIT 1
		typedef signed __int64     cintptr_t;
		typedef unsigned __int64   cuintptr_t;
	#else
		typedef signed long        cintptr_t;
		typedef unsigned long      cuintptr_t;
	#endif
	#define ZHAVE_INT64 1
#elif defined(__GNUC__) || defined(__clang__)
	//
	// Unix/GCC/Clang
	//
	typedef signed char            zint8_t;
	typedef unsigned char          zuint8_t;
	typedef signed short           zint16_t;
	typedef unsigned short         zuint16_t;
	typedef signed int             zint32_t;
	typedef unsigned int           zuint32_t;
	#if defined(_WIN64)
		#define ZPTR_IS_64_BIT 1
		typedef signed long long   cintptr_t;
		typedef unsigned long long cuintptr_t;
		typedef signed long long   zint64_t;
		typedef unsigned long long zuint64_t;
	#else
		typedef signed long        cintptr_t;
		typedef unsigned long      cuintptr_t;
		#if defined(__LP64__)
			#define ZPTR_IS_64_BIT 1
			#define ZLONG_IS_64_BIT 1
			typedef signed long        zint64_t;
			typedef unsigned long      zuint64_t;
		#else
			typedef signed long long   zint64_t;
			typedef unsigned long long zuint64_t;
		#endif
	#endif
	#define ZHAVE_INT64 1
#elif defined(__DECCXX)
	//
	// Compaq C++
	//
	typedef signed char            zint8_t;
	typedef unsigned char          zuint8_t;
	typedef signed short           zint16_t;
	typedef unsigned short         zuint16_t;
	typedef signed int             zint32_t;
	typedef unsigned int           zuint32_t;
	typedef signed __int64         zint64_t;
	typedef unsigned __int64       zuint64_t;
	typedef signed long             cintptr_t;
	typedef unsigned long         cuintptr_t;
	#define ZPTR_IS_64_BIT 1
	#define ZLONG_IS_64_BIT 1
	#define ZHAVE_INT64 1
#elif defined(__HP_aCC)
	//
	// HP Ansi C++
	//
	typedef signed char            zint8_t;
	typedef unsigned char          zuint8_t;
	typedef signed short           zint16_t;
	typedef unsigned short         zuint16_t;
	typedef signed int             zint32_t;
	typedef unsigned int           zuint32_t;
	typedef signed long            cintptr_t;
	typedef unsigned long          cuintptr_t;
	#if defined(__LP64__)
		#define ZPTR_IS_64_BIT 1
		#define ZLONG_IS_64_BIT 1
		typedef signed long        zint64_t;
		typedef unsigned long      zuint64_t;
	#else
		typedef signed long long   zint64_t;
		typedef unsigned long long zuint64_t;
	#endif
	#define ZHAVE_INT64 1
#elif defined(__SUNPRO_CC)
	//
	// SUN Forte C++
	//
	typedef signed char            zint8_t;
	typedef unsigned char          zuint8_t;
	typedef signed short           zint16_t;
	typedef unsigned short         zuint16_t;
	typedef signed int             zint32_t;
	typedef unsigned int           zuint32_t;
	typedef signed long            cintptr_t;
	typedef unsigned long          cuintptr_t;
	#if defined(__sparcv9)
		#define ZPTR_IS_64_BIT 1
		#define ZLONG_IS_64_BIT 1
		typedef signed long        zint64_t;
		typedef unsigned long      zuint64_t;
	#else
		typedef signed long long   zint64_t;
		typedef unsigned long long zuint64_t;
	#endif
	#define ZHAVE_INT64 1
#elif defined(__IBMCPP__)
	//
	// IBM XL C++
	//
	typedef signed char            zint8_t;
	typedef unsigned char          zuint8_t;
	typedef signed short           zint16_t;
	typedef unsigned short         zuint16_t;
	typedef signed int             zint32_t;
	typedef unsigned int           zuint32_t;
	typedef signed long            cintptr_t;
	typedef unsigned long          cuintptr_t;
	#if defined(__64BIT__)
		#define ZPTR_IS_64_BIT 1
		#define ZLONG_IS_64_BIT 1
		typedef signed long        zint64_t;
		typedef unsigned long      zuint64_t;
	#else
		typedef signed long long   zint64_t;
		typedef unsigned long long zuint64_t;
	#endif
	#define ZHAVE_INT64 1
#elif defined(__sgi)
	//
	// MIPSpro C++
	//
	typedef signed char            zint8_t;
	typedef unsigned char          zuint8_t;
	typedef signed short           zint16_t;
	typedef unsigned short         zuint16_t;
	typedef signed int             zint32_t;
	typedef unsigned int           zuint32_t;
	typedef signed long            cintptr_t;
	typedef unsigned long          cuintptr_t;
	#if _MIPS_SZLONG == 64
		#define ZPTR_IS_64_BIT 1
		#define ZLONG_IS_64_BIT 1
		typedef signed long        zint64_t;
		typedef unsigned long      zuint64_t;
	#else
		typedef signed long long   zint64_t;
		typedef unsigned long long zuint64_t;
	#endif
	#define ZHAVE_INT64 1
#elif defined(_DIAB_TOOL)
	typedef signed char           zint8_t;
	typedef unsigned char         zuint8_t;
	typedef signed short          zint16_t;
	typedef unsigned short        zuint16_t;
	typedef signed int            zint32_t;
	typedef unsigned int          zuint32_t;
	typedef signed long           cintptr_t;
	typedef unsigned long         cuintptr_t;
	typedef signed long long     zint64_t;
	typedef unsigned long long   zuint64_t;
	#define ZHAVE_INT64 1
#else
#   error "inttypes: Unknown compiler"
#endif

